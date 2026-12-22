// As regras de public/sw.js, com navegador e rede de mentira. No navegador de verdade, a prova é
// tests/navegador/provar-sem-internet.mjs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const SITE = "https://dono.github.io/app/";
const CODIGO = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const somar = (texto) => createHash("sha256").update(texto).digest("base64");

/** Uma entrega do site: as páginas e o código dela dizem o próprio nome. */
function criarEntrega(versao) {
  const arquivos = {
    "index.html": `lista ${versao}`,
    "404.html": `casca ${versao}`,
    "criar/index.html": `criar ${versao}`,
    "tatica/diagonal.html": `diagonal ${versao}`,
    [`js/${versao}/criar.js`]: `código ${versao}`,
    "fonte.ttf": "a mesma fonte",
  };
  const somas = Object.fromEntries(Object.entries(arquivos).map(([n, texto]) => [n, somar(texto)]));
  return { ...arquivos, "versao.json": JSON.stringify({ versao, arquivos: somas }) };
}

/** Os caches do domínio inteiro, como o navegador os guarda. */
function criarCaches() {
  const guardados = new Map();
  const abrir = (nome) => {
    if (!guardados.has(nome)) guardados.set(nome, new Map());
    const itens = guardados.get(nome);
    return {
      match: async (url) => itens.get(url)?.clone(),
      put: async (url, resposta) => {
        if (criado.semEspaco) throw new DOMException("cheio", "QuotaExceededError");
        itens.set(url, new Response(await resposta.text()));
      },
    };
  };
  const criado = {
    semEspaco: false,
    open: async (nome) => abrir(nome),
    keys: async () => [...guardados.keys()],
    delete: async (nome) => guardados.delete(nome),
  };
  return criado;
}

function ligar(entrega) {
  const caches = criarCaches();
  const mundo = { site: entrega, rede: "boa", janelas: [], pedidos: [], caches };
  const ouvintes = {};
  const self = {
    registration: { scope: SITE },
    addEventListener: (nome, ouvir) => (ouvintes[nome] = ouvir),
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined, matchAll: async () => mundo.janelas },
  };
  async function buscar(alvo) {
    const nome = (alvo.url ?? alvo).slice(SITE.length) || "index.html";
    mundo.pedidos.push(nome);
    if (mundo.rede === "pendurada" || mundo.rede.pendura === nome) return new Promise(() => {});
    if (mundo.rede === "fora" || mundo.rede.corta === nome) throw new TypeError("sem rede");
    const corpo = mundo.site[nome];
    if (mundo.rede === "erro") return new Response("fora do ar", { status: 503 });
    return new Response(corpo ?? "não achei", { status: corpo === undefined ? 404 : 200 });
  }
  class Pedido {
    constructor({ url }) {
      this.url = url;
    }
  }
  // Os prazos valem, só que cem vezes mais curtos.
  const logo = (fazer, prazo, ...resto) => setTimeout(fazer, prazo / 100, ...resto);
  new Function("self", "caches", "fetch", "Request", "setTimeout", CODIGO)(
    self,
    caches,
    buscar,
    Pedido,
    logo,
  );

  mundo.disparar = async (nome, dados = {}) => {
    const esperas = [];
    let resposta;
    ouvintes[nome]({
      ...dados,
      waitUntil: (espera) => esperas.push(espera),
      respondWith: (promessa) => (resposta = promessa),
    });
    const respondida = await resposta;
    return { texto: await respondida?.text(), terminar: () => Promise.all(esperas) };
  };
  mundo.abrir = (rota = "", mode = "navigate") =>
    mundo.disparar("fetch", { request: { method: "GET", mode, url: SITE + rota } });
  mundo.instalar = async () => (await mundo.disparar("install")).terminar();
  return mundo;
}

async function visitar() {
  const mundo = ligar(criarEntrega("v1"));
  await mundo.instalar();
  mundo.pedidos.length = 0;
  return mundo;
}

test("sem rede, abre toda rota como o GitHub Pages abriria", async () => {
  const mundo = await visitar();
  mundo.rede = "fora";
  const rotas = {
    "": "lista v1",
    "?a=1": "lista v1",
    criar: "criar v1",
    "criar/": "criar v1",
    "tatica/diagonal": "diagonal v1",
    "tatica/da-pessoa": "casca v1",
    constructor: "casca v1",
    "recebida#1abc": "casca v1",
  };
  for (const [rota, texto] of Object.entries(rotas)) {
    assert.equal((await mundo.abrir(rota)).texto, texto, rota);
  }
  assert.equal((await mundo.abrir("fonte.ttf", "cors")).texto, "a mesma fonte");
});

test("com rede, a versão nova abre na hora e só baixa o que mudou", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  assert.equal((await mundo.abrir()).texto, "lista v2");
  assert.equal(mundo.pedidos.includes("fonte.ttf"), false);
  mundo.rede = "fora";
  assert.equal((await mundo.abrir("criar")).texto, "criar v2");
});

test("sem versão nova, abrir só pergunta qual é a versão", async () => {
  const mundo = await visitar();
  await mundo.abrir();
  assert.deepEqual(mundo.pedidos, ["versao.json"]);
});

test("atualização cortada no meio: segue a antiga inteira, e depois continua", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  mundo.rede = { corta: "js/v2/criar.js" };
  const { texto, terminar } = await mundo.abrir();
  assert.equal(texto, "lista v1");
  await terminar();
  // Os que estavam no ar na hora do corte ainda chegam.
  await new Promise((pronto) => setTimeout(pronto, 20));
  mundo.rede = "boa";
  mundo.pedidos.length = 0;
  assert.equal((await mundo.abrir()).texto, "lista v2");
  assert.deepEqual(mundo.pedidos, ["versao.json", "js/v2/criar.js"]);
});

test("rede que não responde: abre a guardada", async () => {
  const mundo = await visitar();
  mundo.rede = "pendurada";
  assert.equal((await mundo.abrir()).texto, "lista v1");
});

test("versão nova que demora a chegar: abre a guardada", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  mundo.rede = { pendura: "js/v2/criar.js" };
  assert.equal((await mundo.abrir()).texto, "lista v1");
});

test("arquivo que não é da versão anunciada nunca é guardado", async () => {
  const mundo = await visitar();
  // O site mudou de novo entre a lista e o arquivo.
  mundo.site = { ...criarEntrega("v2"), "criar/index.html": "criar v3" };
  assert.equal((await mundo.abrir()).texto, "lista v2", "vem direto do site");
  mundo.rede = "fora";
  assert.equal((await mundo.abrir("criar")).texto, "criar v1");
});

test("sem espaço para a nova, ela vem do site; sem rede, vale a guardada", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  mundo.caches.semEspaco = true;
  assert.equal((await mundo.abrir()).texto, "lista v2");
  mundo.rede = "fora";
  assert.equal((await mundo.abrir()).texto, "lista v1");
});

test("site sem a lista de versão: ninguém fica preso na guardada", async () => {
  const mundo = await visitar();
  mundo.site = { "index.html": "outro app" };
  assert.equal((await mundo.abrir()).texto, "outro app");
});

test("site fora do ar, com erro do servidor: abre a guardada", async () => {
  const mundo = await visitar();
  mundo.rede = "erro";
  assert.equal((await mundo.abrir()).texto, "lista v1");
});

test("página antiga aberta mantém os arquivos dela; sem nenhuma, eles saem", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  mundo.janelas = [{ url: `${SITE}criar` }];
  await (await mundo.abrir()).terminar();
  await (await mundo.abrir()).terminar();
  assert.equal((await mundo.abrir("js/v1/criar.js", "cors")).texto, "código v1");
  mundo.janelas = [{ url: "https://dono.github.io/outro-site/" }];
  await (await mundo.abrir()).terminar();
  assert.deepEqual((await mundo.caches.keys()).sort(), ["prancheta:estado", "prancheta:v2"]);
});

test("não toca no cache nem nos pedidos de outro site do domínio", async () => {
  const mundo = await visitar();
  await mundo.caches.open("outro-site");
  mundo.site = criarEntrega("v2");
  await (await mundo.abrir()).terminar();
  assert.ok((await mundo.caches.keys()).includes("outro-site"));
  const request = { method: "GET", mode: "navigate", url: "https://dono.github.io/outro-site/" };
  assert.equal((await mundo.disparar("fetch", { request })).texto, undefined);
});

test("primeira visita sem espaço: tudo vem do site, sem erro", async () => {
  const mundo = ligar(criarEntrega("v1"));
  mundo.caches.semEspaco = true;
  await mundo.instalar();
  assert.equal((await mundo.abrir()).texto, "lista v1");
  assert.equal((await mundo.abrir("fonte.ttf", "cors")).texto, "a mesma fonte");
});
