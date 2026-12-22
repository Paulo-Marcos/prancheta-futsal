// Faz o app abrir sem internet. As decisões estão em docs/adr/0005-abrir-sem-internet.md.
//
// Uma versão do app só é usada depois de guardada inteira, e a página aberta fica nela até o fim.
// Este arquivo quase não muda: quem diz qual é a versão no ar é versao.json, escrito na exportação.
const SITE = self.registration.scope;
/** Os caches são de todo o domínio, dividido com outros sites: aqui só se mexe no que tem este nome. */
const NOME = "prancheta:";
/** Lista da versão em uso. Gravá-la é o último passo de guardar uma versão. */
const ESTADO = `${NOME}estado`;
const LISTA = `${SITE}versao.json`;
/** Quanto a abertura espera, em milissegundos: saber se há versão nova e, se houver, baixá-la. */
const PRAZO_DA_PERGUNTA = 1500;
const PRAZO_DA_TROCA = 2500;
const DEMOROU = Symbol("demorou");

self.addEventListener("install", (evento) => {
  // Falhar aqui não impede nada: a próxima abertura continua de onde parou.
  evento.waitUntil(
    prepararPrimeira()
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (evento) => evento.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET" || !request.url.startsWith(SITE)) return;
  const resposta = request.mode === "navigate" ? abrirPagina(evento) : abrirArquivo(request);
  evento.respondWith(resposta.catch(() => fetch(request)));
});

async function prepararPrimeira() {
  await guardarVersao(await perguntarVersao(), await lerEmUso());
}

async function abrirPagina(evento) {
  const emUso = await lerEmUso();
  const sozinha = await semOutraJanela();
  const pergunta = perguntarVersao();
  const troca = pergunta.then(async (nova) => {
    if (sozinha) await limparVelhas([emUso?.versao, nova.versao]);
    await guardarVersao(nova, emUso);
  });
  // O que não couber no prazo termina depois de a página abrir, para a próxima vez.
  evento.waitUntil(troca.catch(() => undefined));
  if (!emUso) return buscarPagina(evento.request);

  try {
    const nova = await esperar(pergunta, PRAZO_DA_PERGUNTA);
    if (nova === DEMOROU || nova.versao === emUso.versao) return await lerPagina(emUso, evento);
    const trocou = (await esperar(troca, PRAZO_DA_TROCA)) !== DEMOROU;
    return await lerPagina(trocou ? nova : emUso, evento);
  } catch (erro) {
    // Há rede, mas a versão nova não pôde ser guardada, como num aparelho sem espaço. Ficar na
    // velha prenderia a pessoa nela: a página vem do site, como se este arquivo não existisse.
    if (!semRede(erro)) {
      const doSite = await esperar(buscarPagina(evento.request), PRAZO_DA_TROCA).catch(() => null);
      if (doSite && doSite !== DEMOROU && doSite.status < 500) return doSite;
    }
    return lerPagina(emUso, evento);
  }
}

/** Todo arquivo que não é página tem no endereço a versão ou a soma: achar em qualquer uma serve. */
async function abrirArquivo(request) {
  const emUso = await lerEmUso();
  const versoes = (await caches.keys()).filter((nome) => nome.startsWith(NOME) && nome !== ESTADO);
  const daEmUso = NOME + emUso?.versao;
  for (const nome of versoes.sort((a, b) => (b === daEmUso) - (a === daEmUso))) {
    const guardado = await (await caches.open(nome)).match(request.url);
    if (guardado) return guardado;
  }
  return fetch(request);
}

async function perguntarVersao() {
  const resposta = await fetch(LISTA, { cache: "no-store" });
  if (!resposta.ok) throw new Error(`versao.json respondeu ${resposta.status}`);
  return resposta.json();
}

let guardando = null;

/** Abas que abrem juntas dividem o mesmo trabalho. */
function guardarVersao(nova, emUso) {
  if (nova.versao === emUso?.versao) return Promise.resolve();
  if (guardando?.versao !== nova.versao) {
    const vez = { versao: nova.versao };
    vez.fim = copiarArquivos(nova, emUso)
      .then(() => {
        // Outra versão saiu no meio do caminho: a que vale é a dela.
        if (guardando === vez) return usarVersao(nova);
      })
      .finally(() => {
        if (guardando === vez) guardando = null;
      });
    guardando = vez;
  }
  return guardando.fim;
}

async function copiarArquivos({ versao, arquivos }, emUso) {
  const cache = await caches.open(NOME + versao);
  const velho = emUso && (await caches.open(NOME + emUso.versao));
  const iguais = new Map(Object.entries(emUso?.arquivos ?? {}).map(([nome, soma]) => [soma, nome]));
  const fila = Object.entries(arquivos);

  async function copiarDaFila() {
    for (let item = fila.shift(); item; item = fila.shift()) {
      const [nome, soma] = item;
      if (await cache.match(SITE + nome)) continue;
      const igual = iguais.has(soma) && (await velho.match(SITE + iguais.get(soma)));
      await cache.put(SITE + nome, igual || (await baixar(nome, soma)));
    }
  }

  try {
    // Poucos por vez: se a rede cair, o que já chegou inteiro não se perde.
    await Promise.all([1, 2, 3, 4].map(copiarDaFila));
  } catch (erro) {
    fila.length = 0;
    if (!semRede(erro)) await caches.delete(NOME + versao);
    throw erro;
  }
}

/** Aproveita o que o navegador acabou de baixar para a página, desde que seja desta versão. */
async function baixar(nome, soma) {
  for (const cache of ["default", "reload"]) {
    const resposta = await fetch(SITE + nome, { cache });
    if (resposta.ok && (await somar(resposta.clone())) === soma) return resposta;
  }
  throw new Error(`${nome} não é o desta versão`);
}

async function somar(resposta) {
  const soma = await crypto.subtle.digest("SHA-256", await resposta.arrayBuffer());
  return btoa(String.fromCharCode(...new Uint8Array(soma)));
}

async function lerEmUso() {
  const lista = await (await caches.open(ESTADO)).match(LISTA);
  return lista?.json();
}

async function usarVersao(lista) {
  await (await caches.open(ESTADO)).put(LISTA, new Response(JSON.stringify(lista)));
}

/** Uma página aberta ainda busca arquivos da versão dela. Só se apaga quando não há nenhuma. */
async function limparVelhas(ficam) {
  const nomes = [ESTADO, ...ficam.map((versao) => NOME + versao)];
  const velhas = (await caches.keys()).filter(
    (nome) => nome.startsWith(NOME) && !nomes.includes(nome),
  );
  await Promise.all(velhas.map((nome) => caches.delete(nome)));
}

async function semOutraJanela() {
  const janelas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  return !janelas.some(({ url }) => url.startsWith(SITE));
}

async function lerPagina(versao, { request }) {
  const cache = await caches.open(NOME + versao.versao);
  const pagina = await cache.match(SITE + acharPagina(versao.arquivos, request.url));
  return pagina ?? buscarPagina(request);
}

/** O mesmo que o GitHub Pages faz com o endereço. Rota sem arquivo abre pela 404.html. */
function acharPagina(arquivos, url) {
  const nome = new URL(url).pathname.slice(new URL(SITE).pathname.length).replace(/\/$/, "");
  const candidatos = nome ? [nome, `${nome}.html`, `${nome}/index.html`] : ["index.html"];
  const nomes = Object.keys(arquivos);
  return candidatos.find((candidato) => nomes.includes(candidato)) ?? "404.html";
}

/** Confere com o site mesmo que o navegador tenha uma cópia recente, que pode ser da versão velha. */
function buscarPagina(request) {
  return fetch(new Request(request, { cache: "no-cache" }));
}

/** O `fetch` só falha com TypeError quando a rede falha. */
function semRede(erro) {
  return erro instanceof TypeError;
}

function esperar(promessa, prazo) {
  return Promise.race([promessa, new Promise((resolver) => setTimeout(resolver, prazo, DEMOROU))]);
}
