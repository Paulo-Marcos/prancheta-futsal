import assert from "node:assert/strict";
import { test } from "node:test";
import { acharQuebrados } from "../scripts/preparar-web.mjs";

const arquivos = new Set(["/index.html", "/instalar.html", "/icones/a.png"]);
const existe = (caminho) => arquivos.has(caminho);
const achar = (html) => acharQuebrados(html, "/app", existe);

test("aceita página, arquivo e raiz dentro da pasta do site", () => {
  const html = '<a href="/app/instalar"></a><img src="/app/icones/a.png"><a href="/app"></a>';
  assert.deepEqual(achar(html), []);
});

test("reprova endereço que ignora a pasta do site", () => {
  assert.deepEqual(achar('<link href="/icones/a.png">'), ["/icones/a.png"]);
  assert.deepEqual(achar('<link href="/aplicativo/a.png">'), ["/aplicativo/a.png"]);
});

test("reprova arquivo que não foi exportado", () => {
  assert.deepEqual(achar('<script src="/app/some.js"></script>'), ["/app/some.js"]);
});
