// O que não pode sair na exportação nem ficar guardado no navegador.
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { conferirValores } from "../../scripts/exportar-web.mjs";
import { prepararPasta, temChaveSecreta } from "../../scripts/preparar-web.mjs";
import { SITE, visitar } from "../navegadorDeMentira.mjs";

const montarJwt = (papel) =>
  [
    { alg: "HS256", typ: "JWT" },
    { iss: "supabase", role: papel },
  ]
    .map((parte) => Buffer.from(JSON.stringify(parte)).toString("base64url"))
    .concat("assinatura")
    .join(".");
// Montada aqui para nenhum arquivo do repositório parecer guardar uma chave de verdade.
const SECRETA = ["sb", "secret", "exemplo123"].join("_");

test("reconhece a chave secreta nos dois formatos, e deixa passar a pública", () => {
  assert.equal(temChaveSecreta(`a="${SECRETA}"`), true);
  assert.equal(temChaveSecreta(`a="${montarJwt("service_role")}"`), true);
  assert.equal(temChaveSecreta(`a="${montarJwt("anon")}"`), false);
  assert.equal(temChaveSecreta('a="sb_publishable_exemplo123"'), false);
});

const ENDERECO = "https://projeto.supabase.co";
const PUBLICA = "sb_publishable_exemplo-123";
const conferir = (endereco, chave) =>
  Object.values(
    conferirValores({
      EXPO_PUBLIC_SUPABASE_URL: endereco,
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: chave,
    }),
  );

test("os dois valores saem aparados, e os dois vazios são a equipe desligada", () => {
  assert.deepEqual(conferir(`  ${ENDERECO}/ \n`, `\t${PUBLICA}\n`), [ENDERECO, PUBLICA]);
  const anon = montarJwt("anon");
  assert.deepEqual(conferir(ENDERECO, anon), [ENDERECO, anon]);
  assert.deepEqual(conferir("http://127.0.0.1:4811", PUBLICA)[0], "http://127.0.0.1:4811");
  assert.deepEqual(conferir("", ""), ["", ""]);
  assert.deepEqual(conferir(undefined, "  "), ["", ""]);
});

for (const [nome, endereco, chave, aviso] of [
  ["só o endereço", ENDERECO, " ", /PUBLISHABLE_KEY, não/],
  ["só a chave", "", PUBLICA, /SUPABASE_URL, não/],
  ["endereço sem https", "http://projeto.supabase.co", PUBLICA, /SUPABASE_URL não é/],
  ["endereço que só parece desta máquina", "http://127.0.0.1.fora.test", PUBLICA, /_URL não é/],
  ["endereço sem protocolo", "projeto.supabase.co", PUBLICA, /SUPABASE_URL não é/],
  ["endereço com caminho", `${ENDERECO}/rest/v1`, PUBLICA, /SUPABASE_URL não é/],
  ["endereço com senha", "https://eu:senha@projeto.supabase.co", PUBLICA, /_URL não é/],
  ["os dois trocados", PUBLICA, ENDERECO, /não é/],
  ["chave de outra coisa", ENDERECO, "segredo-qualquer", /não é uma chave publicável/],
  ["chave com sobra no meio", ENDERECO, "sb_publishable_ab cd", /não é uma chave publicável/],
  ["JWT de quem entrou", ENDERECO, montarJwt("authenticated"), /não é uma chave publicável/],
  ["chave secreta", ENDERECO, SECRETA, /chave secreta/],
  ["chave de serviço", ENDERECO, montarJwt("service_role"), /chave secreta/],
  ["secreta no lugar do endereço", SECRETA, PUBLICA, /chave secreta/],
]) {
  test(`a exportação nem começa com ${nome}, e o aviso não mostra o que veio`, () => {
    assert.throws(
      () => conferir(endereco, chave),
      ({ message }) => {
        assert.match(message, aviso);
        for (const valor of [endereco, chave].map((v) => v.trim()).filter(Boolean)) {
          assert.equal(message.includes(valor), false, "mostrou o valor");
        }
        return true;
      },
    );
  });
}

test("o comando de exportar é o que confere, e para antes de escrever qualquer coisa", () => {
  const raiz = fileURLToPath(new URL("../..", import.meta.url));
  const { scripts } = JSON.parse(readFileSync(join(raiz, "package.json"), "utf8"));
  assert.match(scripts["exportar:web"], /^node scripts\/exportar-web\.mjs && /);
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [join(raiz, "scripts/exportar-web.mjs")],
    {
      encoding: "utf8",
      timeout: 20_000,
      env: {
        ...process.env,
        EXPO_PUBLIC_SUPABASE_URL: ENDERECO,
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "chave-errada",
      },
    },
  );
  assert.equal(status, 1);
  assert.match(stderr, /A exportação parou/);
  assert.doesNotMatch(stdout + stderr, /chave-errada/);
});

function exportarCom(t, chave) {
  const dist = mkdtempSync(join(tmpdir(), "prancheta-"));
  t.after(() => rmSync(dist, { recursive: true, force: true }));
  const casca =
    '<div id="root">x</div><style id="expo-generated-fonts"></style><script>globalThis.__EXPO_ROUTER_HYDRATE__=true;</script>';
  const arquivos = {
    "+not-found.html": casca,
    "index.html": casca,
    "manifest.webmanifest": '{"start_url":"./","scope":"./","icons":[]}',
    "sw.js": "",
    "_expo/static/js/web/entrada.js": `const chave="${chave}"`,
  };
  for (const [nome, texto] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(dist, nome)), { recursive: true });
    writeFileSync(join(dist, nome), texto);
  }
  return prepararPasta(dist, { base: "/app", semInternet: true });
}

test("a exportação para com a chave secreta, diz qual trocar e não a escreve no aviso", (t) => {
  for (const chave of [SECRETA, montarJwt("service_role")]) {
    assert.throws(
      () => exportarCom(t, chave),
      ({ message }) => {
        assert.match(message, /EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY trouxe uma chave secreta/);
        assert.match(message, /sb_publishable_/);
        assert.equal(message.includes(chave), false);
        return true;
      },
    );
  }
  assert.deepEqual(exportarCom(t, "sb_publishable_exemplo123").quebrados, []);
});

test("o service worker não responde pelo banco nem guarda endereço com código", async () => {
  const mundo = await visitar();
  const banco = "https://projeto.supabase.co/rest/v1/membro?select=papel";
  const { respondida } = await mundo.disparar("fetch", {
    request: { method: "GET", mode: "cors", url: banco },
  });
  assert.equal(respondida, undefined, "o pedido ao banco segue direto pela rede");

  await (await mundo.abrir("convite?code=codigo-do-google")).terminar();
  await (await mundo.abrir("equipe?code=codigo-do-google")).terminar();
  for (const nome of await mundo.caches.keys()) {
    for (const url of await (await mundo.caches.open(nome)).keys()) {
      assert.ok(url.startsWith(SITE), url);
      assert.doesNotMatch(url, /code=|supabase/);
    }
  }
});
