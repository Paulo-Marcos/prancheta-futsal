import assert from "node:assert/strict";
import { test } from "node:test";
import {
  acharQuebrados,
  acharQuebradosNoManifesto,
  esvaziarCasca,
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
