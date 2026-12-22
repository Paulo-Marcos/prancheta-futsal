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
/** Quanto a abertura espera, em milissegundos: pela resposta sobre a versão e, ao todo, pela nova. */
const PRAZO_DA_PERGUNTA = 1500;
const PRAZO = 4000;
/**
 * Quanto um arquivo pode ficar sem receber nada. É pela falta de avanço, e não pelo tempo todo, para
 * não cortar quem baixa devagar. Sem isto, um que parasse no meio seguraria toda versão nova.
 */
const PRAZO_SEM_AVANCO = 60_000;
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

  const fimDaPergunta = esgotar(PRAZO_DA_PERGUNTA);
  const fim = esgotar(PRAZO);
  try {
    const nova = await Promise.race([pergunta, fimDaPergunta]);
    if (nova === DEMOROU || nova.versao === emUso.versao) return await lerPagina(emUso, evento);
    const trocou = (await Promise.race([troca, fim])) !== DEMOROU;
    return await lerPagina(trocou ? nova : emUso, evento);
  } catch (erro) {
    // O site atende, mas a versão nova não pôde ser guardada, como num aparelho sem espaço. Ficar
    // na velha prenderia a pessoa nela: a página vem do site, como se este arquivo não existisse.
    if (!semSite(erro)) {
      const doSite = await Promise.race([buscarPaginaInteira(evento.request), fim]).catch(
        () => null,
      );
      if (doSite && doSite !== DEMOROU) return doSite;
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
  const resposta = await buscar(LISTA, { cache: "no-store" });
  const lista = resposta.ok && (await resposta.json());
  if (!lista?.versao || !lista.arquivos) throw new Error("versao.json não diz a versão");
  return lista;
}

let guardando = null;

/** Abas que abrem juntas dividem o mesmo trabalho. */
function guardarVersao(nova, emUso) {
  if (nova.versao === emUso?.versao) {
    // O site voltou para a que está em uso: outra que ainda esteja baixando não vale mais.
    guardando = null;
    return Promise.resolve();
  }
  if (guardando?.versao !== nova.versao) {
    const vez = { versao: nova.versao };
    vez.fim = copiarArquivos(nova, emUso)
      .then(() => {
        // Outra versão saiu no meio do caminho: a que vale é a dela.
        if (guardando === vez) return umPorVez(() => usarVersao(nova));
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
    if (!semSite(erro)) await caches.delete(NOME + versao);
    throw erro;
  }
}

/** Aproveita o que o navegador acabou de baixar para a página, desde que seja desta versão. */
async function baixar(nome, soma) {
  for (const cache of ["default", "reload"]) {
    const corte = new AbortController();
    let relogio;
    const avancou = () => {
      clearTimeout(relogio);
      relogio = setTimeout(() => corte.abort(), PRAZO_SEM_AVANCO);
    };
    try {
      avancou();
      const resposta = await buscar(SITE + nome, { cache, signal: corte.signal });
      if (resposta.ok && (await somar(resposta.clone(), avancou)) === soma) return resposta;
    } finally {
      clearTimeout(relogio);
    }
  }
  throw new Error(`${nome} não é o desta versão`);
}

async function somar(resposta, avancou) {
  const partes = [];
  const leitor = resposta.body.getReader();
  for (let parte = await leitor.read(); !parte.done; parte = await leitor.read()) {
    partes.push(parte.value);
    avancou();
  }
  const soma = await crypto.subtle.digest("SHA-256", await new Blob(partes).arrayBuffer());
  return btoa(String.fromCharCode(...new Uint8Array(soma)));
}

async function lerEmUso() {
  const lista = await (await caches.open(ESTADO)).match(LISTA);
  return lista?.json();
}

let ultima = Promise.resolve();

/** Usar uma versão e apagar outra ao mesmo tempo deixaria em uso uma que já não está guardada. */
function umPorVez(fazer) {
  ultima = ultima.then(fazer, fazer);
  return ultima;
}

async function usarVersao(lista) {
  const guardados = await (await caches.open(NOME + lista.versao)).keys();
  if (guardados.length < Object.keys(lista.arquivos).length) {
    throw new Error("a versão foi apagada enquanto terminava de baixar");
  }
  await (await caches.open(ESTADO)).put(LISTA, new Response(JSON.stringify(lista)));
}

/** Uma página aberta ainda busca arquivos da versão dela. Só se apaga quando não há nenhuma. */
function limparVelhas(ficam) {
  return umPorVez(async () => {
    const versoes = [...ficam, (await lerEmUso())?.versao];
    const nomes = [ESTADO, ...versoes.map((versao) => NOME + versao)];
    const velhas = (await caches.keys()).filter(
      (nome) => nome.startsWith(NOME) && !nomes.includes(nome),
    );
    await Promise.all(velhas.map((nome) => caches.delete(nome)));
  });
}

async function semOutraJanela() {
  const janelas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  return !janelas.some(({ url }) => url.startsWith(SITE));
}

async function lerPagina(versao, { request }) {
  const cache = await caches.open(NOME + versao.versao);
  const pagina = await cache.match(SITE + acharPagina(versao.arquivos, request.url));
  if (pagina) return pagina;
  // O navegador apagou a versão por conta própria: sem isto, ela nunca seria guardada de novo.
  if ((await lerEmUso())?.versao === versao.versao) await caches.delete(ESTADO);
  return buscarPagina(request);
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
  return buscar(new Request(request, { cache: "no-cache" }));
}

/** Numa publicação pela metade a página chega antes do código, e abriria em branco. */
async function buscarPaginaInteira(request) {
  const pagina = await buscarPagina(request);
  const html = await pagina.clone().text();
  const codigos = [...html.matchAll(/<script[^>]* src="([^"]+)"/g)].map(([, url]) => url);
  const respostas = await Promise.all(
    codigos.map((url) => buscar(new URL(url, SITE).href, { method: "HEAD", cache: "no-cache" })),
  );
  if (!respostas.every(({ ok }) => ok)) throw new Error("falta código no site");
  return pagina;
}

/**
 * Só "aqui está", "está em outro endereço" e "não existe" são respostas do site. O resto, como
 * excesso de pedidos ou servidor fora do ar, vale o mesmo que não ter rede.
 */
async function buscar(alvo, opcoes) {
  const resposta = await fetch(alvo, opcoes);
  const { ok, status, type } = resposta;
  if (ok || status === 404 || type === "opaqueredirect") return resposta;
  throw new TypeError(`o site respondeu ${status}`);
}

/**
 * Sem rede, o `fetch` falha com TypeError, e `buscar` faz o mesmo quando o site não atende. AbortError
 * é o arquivo que parou de chegar: o que já foi guardado fica, e a próxima abertura continua.
 */
function semSite(erro) {
  return erro instanceof TypeError || erro.name === "AbortError";
}

function esgotar(prazo) {
  return new Promise((resolver) => setTimeout(resolver, prazo, DEMOROU));
}
