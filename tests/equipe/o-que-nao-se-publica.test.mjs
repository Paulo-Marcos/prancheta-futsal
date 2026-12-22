// O que não pode sair na exportação nem ficar guardado no navegador.
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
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
