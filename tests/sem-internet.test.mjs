// As regras de public/sw.js e da saída de emergência, com navegador e rede de mentira. No navegador
// de verdade, a prova é tests/navegador/provar-sem-internet.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { criarEntrega, dormir, ligar, SITE, visitar } from "./navegadorDeMentira.mjs";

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
  await dormir(20);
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
  mundo.rede = { status: 503 };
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

/** Prazo de cada arquivo em segundo plano, que não faz a abertura esperar. */
const SEM_AVANCO = 60_000;

test("arquivo que para no meio, sem erro: solta, e a abertura seguinte só baixa o que falta", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  mundo.rede = { goteja: "js/v2/criar.js" };
  const { texto, terminar } = await mundo.abrir();
  assert.equal(texto, "lista v1");
  await terminar();
  mundo.rede = "boa";
  mundo.pedidos.length = 0;
  assert.equal((await mundo.abrir()).texto, "lista v2");
  assert.deepEqual(mundo.pedidos, ["versao.json", "js/v2/criar.js"]);
});

test("arquivo que nem começa a responder também solta", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  mundo.rede = { pendura: "js/v2/criar.js" };
  await (await mundo.abrir()).terminar();
  mundo.rede = "boa";
  assert.equal((await mundo.abrir()).texto, "lista v2");
});

test("arquivo que chega devagar, mas chega, não é cortado pelo prazo", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  // Dez pedaços, um a cada 15 s dos de verdade: mais que o dobro do prazo, ao todo.
  mundo.rede = { goteja: "js/v2/criar.js", intervalo: 150 };
  const { terminar } = await mundo.abrir();
  await terminar();
  mundo.rede = "fora";
  assert.equal((await mundo.abrir()).texto, "lista v2");
});

/** Abre com a v2 no ar e um arquivo dela que só chega quando o teste soltar. */
async function deixarBaixando() {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  let soltar;
  const ate = new Promise((pronto) => (soltar = pronto));
  mundo.rede = { segura: "js/v2/criar.js", ate };
  const { texto, terminar } = await mundo.abrir();
  assert.equal(texto, "lista v1");
  return { mundo, soltar, terminar };
}

test("a que não coube no prazo termina depois, e quem segura o navegador é o waitUntil", async () => {
  const { mundo, soltar, terminar } = await deixarBaixando();
  soltar();
  await terminar();
  mundo.rede = "fora";
  assert.equal((await mundo.abrir()).texto, "lista v2");
});

for (const janelas of [[], [{ url: `${SITE}criar` }]]) {
  test(`o site volta à v1 com a v2 baixando, ${janelas.length} página aberta: fica a v1`, async () => {
    const { mundo, soltar, terminar } = await deixarBaixando();
    mundo.janelas = janelas;
    mundo.site = { ...criarEntrega("v1"), "js/v2/criar.js": "código v2" };
    assert.equal((await mundo.abrir()).texto, "lista v1");
    soltar();
    await terminar();
    mundo.rede = "fora";
    assert.equal((await mundo.abrir()).texto, "lista v1");
    mundo.rede = "boa";
    mundo.site = criarEntrega("v2");
    assert.equal((await mundo.abrir()).texto, "lista v2");
    mundo.rede = "fora";
    assert.equal((await mundo.abrir("criar")).texto, "criar v2");
  });
}

test("limpar no instante em que a versão passa a valer não a apaga", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  let outra;
  mundo.caches.antesDeGravar = async (nome) => {
    if (nome !== "prancheta:estado" || outra) return;
    mundo.site = criarEntrega("v1");
    outra = mundo.abrir();
    await dormir(20);
  };
  await (await mundo.abrir()).terminar();
  await (await outra).terminar();
  mundo.rede = "fora";
  assert.match((await mundo.abrir()).texto, /^lista v[12]$/);
});

test("a versão apagada por fora enquanto baixava nunca passa a valer", async () => {
  const { mundo, soltar, terminar } = await deixarBaixando();
  // É o que faria a versão anterior deste mesmo arquivo, ainda terminando uma abertura.
  await mundo.caches.delete("prancheta:v2");
  soltar();
  await terminar();
  mundo.rede = "fora";
  assert.equal((await mundo.abrir()).texto, "lista v1");
  // Recusar uma vez não pode travar as seguintes.
  mundo.rede = "boa";
  await (await mundo.abrir()).terminar();
  mundo.rede = "fora";
  assert.equal((await mundo.abrir()).texto, "lista v2");
});

test("não conseguir apagar a versão velha uma vez não impede a seguinte de valer", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  await (await mundo.abrir()).terminar();
  mundo.caches.naoApaga = true;
  await (await mundo.abrir()).terminar();
  mundo.caches.naoApaga = false;
  mundo.site = criarEntrega("v3");
  await (await mundo.abrir()).terminar();
  mundo.rede = "fora";
  assert.equal((await mundo.abrir()).texto, "lista v3");
});

test("se o navegador apagar a versão guardada, a abertura seguinte a guarda de novo", async () => {
  const mundo = await visitar();
  await mundo.caches.delete("prancheta:v1");
  assert.equal((await mundo.abrir()).texto, "lista v1", "vem do site");
  await (await mundo.abrir()).terminar();
  mundo.rede = "fora";
  assert.equal((await mundo.abrir()).texto, "lista v1");
});

for (const status of [403, 429, 500, 503]) {
  test(`o site recusa com ${status}: abre a guardada, não o erro`, async () => {
    const mundo = await visitar();
    mundo.site = criarEntrega("v2");
    mundo.rede = { status };
    assert.equal((await mundo.abrir()).texto, "lista v1");
    mundo.rede = { status, recusa: "versao.json" };
    assert.equal((await mundo.abrir()).texto, "lista v1");
    // A versão nova não cabe e a página dela é recusada.
    mundo.caches.semEspaco = true;
    mundo.rede = { status, recusa: "index.html" };
    assert.equal((await mundo.abrir()).texto, "lista v1");
  });
}

test("publicação pela metade, página nova sem o código dela: abre a guardada", async () => {
  const pagina = { "index.html": 'lista v2<script src="/app/js/v2/criar.js"></script>' };
  const mundo = await visitar();
  mundo.site = criarEntrega("v2", pagina);
  delete mundo.site["js/v2/criar.js"];
  assert.equal((await mundo.abrir()).texto, "lista v1");
  mundo.site = criarEntrega("v2", pagina);
  assert.match((await mundo.abrir()).texto, /^lista v2/);
});

for (const lista of ["{}", "null", "[]", '"v2"', '{"versao":"v2"}', "<h1>entre na rede</h1>"]) {
  test(`versao.json com ${lista}: vale o que o site mandar`, async () => {
    const mundo = await visitar();
    mundo.site = { ...criarEntrega("v2"), "versao.json": lista };
    assert.equal((await mundo.abrir()).texto, "lista v2");
  });
}

test("sem espaço, endereço que o site redireciona segue o redirecionamento", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  mundo.caches.semEspaco = true;
  mundo.rede = { redireciona: "criar" };
  assert.equal((await mundo.abrir("criar")).respondida.type, "opaqueredirect");
});

test("a espera toda tem um limite só, de 4 segundos, mesmo com a página do site pendurada", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  mundo.caches.semEspaco = true;
  mundo.rede = { pendura: "index.html" };
  assert.equal((await mundo.abrir()).texto, "lista v1");
  const daAbertura = mundo.prazos.filter((prazo) => prazo !== SEM_AVANCO);
  assert.deepEqual(daAbertura, [1500, 4000]);
});

test("cópia recente do cache comum não esconde a entrega nova", async () => {
  const mundo = await visitar();
  mundo.comum = criarEntrega("v1");
  mundo.site = criarEntrega("v2");
  assert.equal((await mundo.abrir()).texto, "lista v2");
  mundo.rede = "fora";
  assert.equal((await mundo.abrir("criar")).texto, "criar v2");

  const cheio = await visitar();
  cheio.comum = criarEntrega("v1");
  cheio.site = criarEntrega("v2");
  cheio.caches.semEspaco = true;
  assert.equal((await cheio.abrir()).texto, "lista v2");
});

test("service worker novo assume logo, até quando não consegue baixar nada", async () => {
  const mundo = ligar(criarEntrega("v1"));
  mundo.rede = "fora";
  await mundo.instalar();
  await (await mundo.disparar("activate")).terminar();
  assert.deepEqual(mundo.feitos, ["skipWaiting", "claim"]);
});

test("página aberta que ele ainda não controla também conta como aberta", async () => {
  const mundo = await visitar();
  mundo.site = criarEntrega("v2");
  mundo.janelas = [{ url: `${SITE}criar`, semControle: true }];
  await (await mundo.abrir()).terminar();
  await (await mundo.abrir()).terminar();
  assert.ok((await mundo.caches.keys()).includes("prancheta:v1"));
});

test("aparelho que bloqueia o cache: tudo vem do site", async () => {
  const mundo = ligar(criarEntrega("v1"));
  mundo.caches.bloqueado = true;
  await mundo.instalar();
  assert.equal((await mundo.abrir()).texto, "lista v1");
});

test("só responde por leitura", async () => {
  const mundo = await visitar();
  assert.equal((await mundo.abrir("", "cors", "POST")).respondida, undefined);
});

const emergencia = () => ligar(criarEntrega("v2"), "scripts/desligar-sem-internet.js");

/** O que uma pessoa com a v1 guardada tem no aparelho quando a emergência chega. */
async function guardarV1(mundo) {
  await mundo.caches.open("outro-site");
  const cache = await mundo.caches.open("prancheta:v1");
  await cache.put(`${SITE}js/v1/criar.js`, new Response("código v1"));
  await cache.put(`${SITE}fonte.ttf`, new Response("fonte estragada"));
}

test("emergência com página antiga aberta: não tira o código de baixo dela", async () => {
  const mundo = emergencia();
  await guardarV1(mundo);
  mundo.janelas = [{ url: `${SITE}criar` }];
  await mundo.instalar();
  await (await mundo.disparar("activate")).terminar();
  await (await mundo.abrir()).terminar();
  assert.equal((await mundo.abrir("js/v1/criar.js", "cors")).texto, "código v1");
  assert.equal((await mundo.abrir("fonte.ttf", "cors")).texto, "a mesma fonte", "o site vale mais");
  mundo.rede = "fora";
  assert.equal((await mundo.abrir("js/v1/criar.js", "cors")).texto, "código v1");
  assert.deepEqual(mundo.feitos, ["skipWaiting"]);
});

test("emergência sem página antiga: apaga só o que é do app e sai, sem responder por página", async () => {
  const mundo = emergencia();
  await guardarV1(mundo);
  const { respondida, terminar } = await mundo.abrir();
  await terminar();
  assert.equal(respondida, undefined);
  assert.deepEqual(await mundo.caches.keys(), ["outro-site"]);
  assert.deepEqual(mundo.feitos, ["unregister"]);
});

test("emergência: página que ela não controla também conta como aberta", async () => {
  const mundo = emergencia();
  await guardarV1(mundo);
  mundo.janelas = [{ url: `${SITE}criar`, semControle: true }];
  await (await mundo.abrir()).terminar();
  assert.ok((await mundo.caches.keys()).includes("prancheta:v1"));
  assert.deepEqual(mundo.feitos, []);
  mundo.janelas = [{ url: "https://dono.github.io/outro-site/" }];
  await (await mundo.abrir()).terminar();
  assert.deepEqual(mundo.feitos, ["unregister"], "a de outro site não conta");
});

test("emergência: não responde por outro site do domínio nem por gravação", async () => {
  const mundo = emergencia();
  await guardarV1(mundo);
  const request = { method: "GET", mode: "cors", url: "https://dono.github.io/outro-site/a.js" };
  const deFora = await mundo.disparar("fetch", { request });
  assert.equal(deFora.respondida, undefined);
  assert.equal((await mundo.abrir("a.js", "cors", "POST")).respondida, undefined);
  assert.deepEqual(mundo.pedidos, []);
});
