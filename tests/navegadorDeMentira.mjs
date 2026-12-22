// Navegador e rede de mentira, para rodar um service worker sem navegador.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export const SITE = "https://dono.github.io/app/";

const ler = (nome) => readFileSync(new URL(`../${nome}`, import.meta.url), "utf8");
const somar = (texto) => createHash("sha256").update(texto).digest("base64");
export const dormir = (prazo) => new Promise((pronto) => setTimeout(pronto, prazo));

/** Uma entrega do site: as páginas e o código dela dizem o próprio nome. */
export function criarEntrega(versao, mudancas = {}) {
  const arquivos = {
    "index.html": `lista ${versao}`,
    "404.html": `casca ${versao}`,
    "criar/index.html": `criar ${versao}`,
    "tatica/diagonal.html": `diagonal ${versao}`,
    [`js/${versao}/criar.js`]: `código ${versao}`,
    "fonte.ttf": "a mesma fonte",
    ...mudancas,
  };
  const somas = Object.fromEntries(Object.entries(arquivos).map(([n, texto]) => [n, somar(texto)]));
  return { ...arquivos, "versao.json": JSON.stringify({ versao, arquivos: somas }) };
}

/** Os caches do domínio inteiro, como o navegador os guarda. */
function criarCaches() {
  const guardados = new Map();
  const criado = {
    semEspaco: false,
    /** Deixa um teste entrar no meio de uma gravação. */
    antesDeGravar: async () => undefined,
    async open(nome) {
      if (criado.bloqueado) throw new DOMException("bloqueado", "SecurityError");
      if (!guardados.has(nome)) guardados.set(nome, new Map());
      // Cache apagado continua existindo para quem já o tinha aberto, como no navegador.
      const itens = guardados.get(nome);
      return {
        match: async (url) => itens.get(url)?.clone(),
        keys: async () => [...itens.keys()],
        async put(url, resposta) {
          if (criado.semEspaco) throw new DOMException("cheio", "QuotaExceededError");
          const texto = await resposta.text();
          await criado.antesDeGravar(nome);
          itens.set(url, new Response(texto));
        },
      };
    },
    keys: async () => [...guardados.keys()],
    async delete(nome) {
      if (criado.naoApaga) throw new DOMException("não deu", "UnknownError");
      return guardados.delete(nome);
    },
  };
  return criado;
}

/**
 * `rede` é "boa", "fora", "pendurada" ou um objeto que estraga só um arquivo: `corta`, `pendura`,
 * `segura` (com `ate`, uma promessa), `recusa` (com `status`; sem nome, recusa tudo) ou `goteja`,
 * que manda um pedaço a cada `intervalo`; sem ele, manda o primeiro e para, sem erro nem fim.
 */
export function ligar(entrega, codigo = "public/sw.js") {
  const caches = criarCaches();
  const mundo = {
    site: entrega,
    rede: "boa",
    janelas: [],
    pedidos: [],
    prazos: [],
    feitos: [],
    /** O cache comum do navegador, que responde sem perguntar ao site. */
    comum: {},
    caches,
  };
  const ouvintes = {};
  const self = {
    registration: { scope: SITE, unregister: async () => mundo.feitos.push("unregister") },
    addEventListener: (nome, ouvir) => (ouvintes[nome] = ouvir),
    skipWaiting: async () => mundo.feitos.push("skipWaiting"),
    clients: {
      claim: async () => mundo.feitos.push("claim"),
      matchAll: async ({ includeUncontrolled }) =>
        mundo.janelas.filter((janela) => includeUncontrolled || !janela.semControle),
    },
  };
  async function buscar(alvo, opcoes = {}) {
    const { rede } = mundo;
    const nome = (alvo.url ?? alvo).slice(SITE.length) || "index.html";
    const modo = opcoes.cache ?? alvo.cache ?? "default";
    if (modo === "default" && nome in mundo.comum) return new Response(mundo.comum[nome]);
    mundo.pedidos.push(nome);
    if (rede === "pendurada" || rede.pendura === nome) {
      return new Promise((_, recusar) => {
        opcoes.signal?.addEventListener("abort", () => recusar(opcoes.signal.reason));
      });
    }
    if (rede === "fora" || rede.corta === nome) throw new TypeError("sem rede");
    if (rede.segura === nome) await rede.ate;
    if (rede.status && (rede.recusa ?? nome) === nome) {
      return new Response("recusado", { status: rede.status });
    }
    if (rede.redireciona === nome) {
      const resposta = new Response("");
      const dados = { ok: false, status: 0, type: "opaqueredirect", clone: () => new Response("") };
      for (const [campo, value] of Object.entries(dados)) {
        Object.defineProperty(resposta, campo, { value });
      }
      return resposta;
    }
    const corpo = mundo.site[nome];
    if (rede.goteja === nome) return new Response(gotejar(corpo, rede.intervalo, opcoes.signal));
    return new Response(corpo ?? "não achei", { status: corpo === undefined ? 404 : 200 });
  }
  class Pedido {
    constructor({ url }, { cache }) {
      Object.assign(this, { url, cache });
    }
  }
  // Os prazos valem, só que cem vezes mais curtos.
  const logo = (fazer, prazo, ...resto) => {
    mundo.prazos.push(prazo);
    return setTimeout(fazer, prazo / 100, ...resto);
  };
  new Function("self", "caches", "fetch", "Request", "setTimeout", ler(codigo))(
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
    return {
      respondida,
      texto: await respondida?.text(),
      terminar: () => Promise.all(esperas),
    };
  };
  mundo.abrir = (rota = "", mode = "navigate", method = "GET") =>
    mundo.disparar("fetch", { request: { method, mode, url: SITE + rota } });
  mundo.instalar = async () => (await mundo.disparar("install")).terminar();
  return mundo;
}

/** Quem já visitou o app com internet e tem a v1 guardada. */
export async function visitar() {
  const mundo = ligar(criarEntrega("v1"));
  await mundo.instalar();
  mundo.pedidos.length = 0;
  return mundo;
}

function gotejar(texto, intervalo, corte) {
  const letras = [...new TextEncoder().encode(texto)].map((byte) => Uint8Array.of(byte));
  return new ReadableStream({
    async start(saida) {
      corte?.addEventListener("abort", () => saida.error(corte.reason));
      for (const [i, letra] of letras.entries()) {
        if (i > 0) await (intervalo ? dormir(intervalo) : new Promise(() => {}));
        if (corte?.aborted) return;
        saida.enqueue(letra);
      }
      saida.close();
    },
  });
}
