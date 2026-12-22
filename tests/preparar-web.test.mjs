import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import {
  acharForaDaLista,
  acharQuebrados,
  acharQuebradosNoManifesto,
  esvaziarCasca,
  listarArquivos,
  marcarVersao,
  prepararPasta,
} from "../scripts/preparar-web.mjs";

const arquivos = new Set(["/index.html", "/instalar.html", "/icones/a.png"]);
const existe = (caminho) => arquivos.has(caminho);
const achar = (html) => acharQuebrados(html, "/app", existe);

test("aceita página, arquivo e raiz dentro da pasta do site", () => {
  const html = '<a href="/app/instalar"></a><img src="/app/icones/a.png"><a href="/app"></a>';
  assert.deepEqual(achar(html), []);
});

test("reprova endereço que ignora a pasta do site", () => {
  // Do mesmo tamanho da pasta, ou começando por ela: o arquivo existe, a pasta é que é outra.
  assert.deepEqual(achar('<link href="/xyz/icones/a.png">'), ["/xyz/icones/a.png"]);
  assert.deepEqual(
    acharQuebrados('<link href="/app2/a">', "/app", () => true),
    ["/app2/a"],
  );
  assert.deepEqual(achar('<link href="/icones/a.png">'), ["/icones/a.png"]);
});

test("reprova arquivo que não foi exportado", () => {
  assert.deepEqual(achar('<script src="/app/some.js"></script>'), ["/app/some.js"]);
});

const manifesto = { start_url: "./", scope: "./", icons: [{ src: "icones/a.png" }] };
const acharNoManifesto = (mudanca) =>
  acharQuebradosNoManifesto({ ...manifesto, ...mudanca }, "/app", existe);

test("aceita manifesto que vale a partir da própria pasta", () => {
  assert.deepEqual(acharNoManifesto({}), []);
  assert.deepEqual(acharNoManifesto({ id: "app/" }), []);
});

test("reprova manifesto que aponta para fora da pasta do site", () => {
  assert.deepEqual(acharNoManifesto({ start_url: "/" }), ["/"]);
  assert.deepEqual(acharNoManifesto({ scope: "/" }), ["/"]);
  assert.deepEqual(acharNoManifesto({ icons: [{ src: "/icones/a.png" }] }), ["/icones/a.png"]);
  // Relativo no id vira a raiz do domínio, e o app dividiria identidade com outro site.
  assert.deepEqual(acharNoManifesto({ id: "./" }), ["/"]);
});

const PAGINA =
  '<body><div id="root"><div>Não está aqui</div></div><style id="expo-generated-fonts">f</style>' +
  '<script src="/app/entrada.js"></script><script>globalThis.__EXPO_ROUTER_HYDRATE__=true;</script></body>';

test("a casca de rota sem arquivo não mostra conteúdo e mantém fontes e scripts", () => {
  const casca = esvaziarCasca(PAGINA);
  assert.doesNotMatch(casca, /Não está aqui|HYDRATE/);
  assert.match(casca, /<div id="root"><\/div><style id="expo-generated-fonts">f<\/style>/);
  assert.match(casca, /entrada\.js/);
});

test("avisa quando a página exportada muda de formato", () => {
  assert.throws(() => esvaziarCasca("<body><main>outra</main></body>"), /mudou de formato/);
});

const CODIGO = "_expo/static/js";

/** Uma exportação pequena, com o que o Expo põe na pasta e o que não vai para a lista. */
function exportar(t, mudancas = {}) {
  const dist = mkdtempSync(join(tmpdir(), "prancheta-dist-"));
  t.after(() => rmSync(dist, { recursive: true }));
  const arquivos = {
    "index.html": `<script src="/app/${CODIGO}/web/entrada-1.js"></script>`,
    "404.html": "casca",
    "+not-found.html": "modelo da casca",
    "tatica/[id].html": "não é servida",
    "tatica/diagonal.html": "diagonal",
    "assets/fonte.ttf": "fonte",
    "sw.js": "código",
    "_expo/.routes.json": "[]",
    [`${CODIGO}/web/entrada-1.js`]: `carregar("/app/${CODIGO}/web/[id]-2.js")`,
    [`${CODIGO}/web/[id]-2.js`]: "tela",
    ...mudancas,
  };
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(dist, nome)), { recursive: true });
    writeFileSync(join(dist, nome), conteudo);
  }
  return dist;
}

test("o endereço do código leva a versão, na pasta e em quem o cita", (t) => {
  const dist = exportar(t);
  const versao = marcarVersao(dist);
  assert.match(versao, /^[0-9a-f]{12}$/);
  const ler = (nome) => readFileSync(join(dist, nome), "utf8");
  assert.equal(ler("index.html"), `<script src="/app/${CODIGO}/${versao}/entrada-1.js"></script>`);
  assert.equal(
    ler(`${CODIGO}/${versao}/entrada-1.js`),
    `carregar("/app/${CODIGO}/${versao}/[id]-2.js")`,
  );
  assert.equal(existsSync(join(dist, CODIGO, "web")), false);
});

test("a versão muda com qualquer arquivo do app, e só com eles", (t) => {
  const base = marcarVersao(exportar(t));
  assert.equal(marcarVersao(exportar(t)), base);
  assert.equal(marcarVersao(exportar(t, { "sw.js": "outro" })), base);
  assert.notEqual(marcarVersao(exportar(t, { "assets/fonte.ttf": "outra" })), base);
});

test("a lista tem todo arquivo servido, com a soma dele, e nenhum outro", (t) => {
  const arquivos = listarArquivos(exportar(t));
  assert.deepEqual(Object.keys(arquivos).sort(), [
    "404.html",
    `${CODIGO}/web/[id]-2.js`,
    `${CODIGO}/web/entrada-1.js`,
    "assets/fonte.ttf",
    "index.html",
    "tatica/diagonal.html",
  ]);
  assert.equal(arquivos["assets/fonte.ttf"], createHash("sha256").update("fonte").digest("base64"));
});

test("reprova arquivo citado que não abriria sem internet", () => {
  const lista = { "a.js": "1", "b@2x.png": "2" };
  const texto = `"/app/a.js" url("/app/b@2x.png") '/app/some.js' "/outro/c.js" "/app/criar"`;
  assert.deepEqual(acharForaDaLista(texto, "/app", lista), ["/app/some.js"]);
});

const MODELO =
  '<div id="root">Não está aqui</div><style id="expo-generated-fonts">f</style>' +
  "<script>globalThis.__EXPO_ROUTER_HYDRATE__=true;</script>";

/** A exportação inteira, com a chave de `semInternet.json` ligada ou desligada. */
function preparar(t, semInternet, mudancas) {
  const manifest = JSON.stringify({ start_url: "./", scope: "./", icons: [] });
  const dist = exportar(t, {
    "+not-found.html": MODELO,
    "manifest.webmanifest": manifest,
    ...mudancas,
  });
  const resultado = prepararPasta(dist, { base: "/app", semInternet });
  return { ...resultado, ler: (nome) => readFileSync(join(dist, nome), "utf8") };
}

for (const semInternet of [true, false]) {
  test(`exportação com a chave ${semInternet ? "ligada" : "desligada"}: sai certa`, (t) => {
    const { quebrados, paginas, versao, ler } = preparar(t, semInternet);
    assert.deepEqual(quebrados, []);
    assert.ok(paginas.includes("404.html"));
    const lista = JSON.parse(ler("versao.json"));
    assert.equal(lista.versao, versao);
    assert.ok(lista.arquivos[`${CODIGO}/${versao}/entrada-1.js`]);
    const saida = new URL("../scripts/desligar-sem-internet.js", import.meta.url);
    assert.equal(ler("sw.js"), semInternet ? "código" : readFileSync(saida, "utf8"));
  });

  test(`a chave ${semInternet ? "ligada" : "desligada"} ainda reprova endereço quebrado`, (t) => {
    const { quebrados } = preparar(t, semInternet, {
      "tatica/diagonal.html": '<img src="/app/some.png">',
    });
    assert.ok(quebrados.includes("tatica/diagonal.html: /app/some.png"));
  });
}

/** O comando de verdade, num projeto pequeno: é ele que a publicação roda. */
function rodarComando(t, ligado) {
  const raiz = mkdtempSync(join(tmpdir(), "prancheta-projeto-"));
  t.after(() => rmSync(raiz, { recursive: true }));
  const doProjeto = (nome) => readFileSync(new URL(`../${nome}`, import.meta.url), "utf8");
  const arquivos = {
    "app.json": JSON.stringify({ expo: { experiments: { baseUrl: "/app" } } }),
    "src/infraestrutura/aparelho/semInternet.json": JSON.stringify({ ligado }),
    "scripts/preparar-web.mjs": doProjeto("scripts/preparar-web.mjs"),
    "scripts/desligar-sem-internet.js": doProjeto("scripts/desligar-sem-internet.js"),
  };
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(raiz, nome)), { recursive: true });
    writeFileSync(join(raiz, nome), conteudo);
  }
  const manifest = JSON.stringify({ start_url: "./", scope: "./", icons: [] });
  const dist = exportar(t, { "+not-found.html": MODELO, "manifest.webmanifest": manifest });
  cpSync(dist, join(raiz, "dist"), { recursive: true });
  execFileSync(process.execPath, [join(raiz, "scripts/preparar-web.mjs")], { timeout: 20_000 });
  return readFileSync(join(raiz, "dist/sw.js"), "utf8");
}

test("o comando obedece à chave do projeto: ligada mantém o sw.js, desligada põe a saída", (t) => {
  const saida = new URL("../scripts/desligar-sem-internet.js", import.meta.url);
  assert.equal(rodarComando(t, true), "código");
  assert.equal(rodarComando(t, false), readFileSync(saida, "utf8"));
});
