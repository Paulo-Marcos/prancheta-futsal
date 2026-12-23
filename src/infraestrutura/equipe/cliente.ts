import { AuthClient, isAuthRetryableFetchError, type Session } from "@supabase/auth-js";
import { PostgrestClient } from "@supabase/postgrest-js";
import type { Banco } from "./equipes";
import { CHAVE_PUBLICA, ENDERECO_DO_BANCO } from "./configuracao";
import { esperarAte } from "./esperarAte";
import { estaSemSinal } from "./navegador";
import { CHAVE_DA_SESSAO, guardaDaSessao } from "./oQueFicaNoAparelho";
import { recusar } from "./respostas";

/** Rede que conecta e não responde: depois disto a pessoa pode tentar de novo. */
const PRAZO_EM_MS = 15_000;
/** A sessão que ainda vale se lê do aparelho em muito menos do que o menor destes. */
const SEM_SINAL_EM_MS = 1000;
const RENOVACAO_EM_MS = 8000;
const headers = { apikey: CHAVE_PUBLICA };

export const login = new AuthClient({
  url: `${ENDERECO_DO_BANCO}/auth/v1`,
  headers,
  fetch: buscarComPrazo,
  storage: guardaDaSessao,
  storageKey: CHAVE_DA_SESSAO,
  flowType: "pkce",
  // Quem lê a volta do Google é a rota, que também a tira do endereço.
  detectSessionInUrl: false,
  // A sessão se renova quando um pedido precisa dela, sem relógio rodando no fundo.
  autoRefreshToken: false,
  // Duas abas entrando ao mesmo tempo: cada volta do Google traz de qual ida ela é.
  experimental: { appendPkceFlowIdToRedirects: true },
});

/** As tabelas e funções da equipe, com a permissão de quem entrou. */
export const banco = abrirBanco();

/** O mesmo, só em nome de `pessoaId`: se outra aba trocou de conta, o pedido nem sai. */
export const bancoDe = (pessoaId: string): Banco => abrirBanco(pessoaId);

function abrirBanco(esperada?: string): Banco {
  return new PostgrestClient(`${ENDERECO_DO_BANCO}/rest/v1`, {
    headers,
    schema: "prancheta",
    fetch: (alvo: RequestInfo | URL, opcoes?: RequestInit) =>
      buscarComoAPessoa(alvo, opcoes, esperada),
    // Quem tenta de novo é a pessoa: repetir sozinho a deixaria segundos sem saber que está sem sinal.
    retry: false,
  });
}

/**
 * Quem entrou neste aparelho, com a sessão renovada se ela venceu. O pacote insiste em renovar por
 * meio minuto, e a tela não espera tudo isso para dizer que está sem internet.
 */
export async function lerSessao(): Promise<Session | null | "sem rede"> {
  const leitura = login.getSession().then(({ data, error }) => {
    return isAuthRetryableFetchError(error) ? "sem rede" : data.session;
  });
  return esperarAte(leitura, estaSemSinal() ? SEM_SINAL_EM_MS : RENOVACAO_EM_MS, "sem rede");
}

/** Confere quem é e assina com a mesma leitura da sessão: entre as duas coisas ninguém entra. */
async function buscarComoAPessoa(
  alvo: RequestInfo | URL,
  opcoes: RequestInit = {},
  esperada?: string,
) {
  const sessao = await lerSessao();
  // Sem isto, quem está sem sinal faria o pedido como alguém de fora, e ouviria "sem permissão".
  if (sessao === "sem rede") throw new TypeError("a sessão não pôde ser renovada");
  if (esperada !== undefined && sessao?.user.id !== esperada) {
    return recusar(sessao ? "outra_conta" : "entre_de_novo");
  }
  const cabecalhos = new Headers(opcoes.headers);
  if (sessao) cabecalhos.set("Authorization", `Bearer ${sessao.access_token}`);
  return buscarComPrazo(alvo, { ...opcoes, headers: cabecalhos });
}

async function buscarComPrazo(alvo: RequestInfo | URL, opcoes: RequestInit = {}) {
  const corte = new AbortController();
  const prazo = setTimeout(() => corte.abort(new TypeError("a rede não respondeu")), PRAZO_EM_MS);
  try {
    return await fetch(alvo, { ...opcoes, signal: corte.signal });
  } finally {
    clearTimeout(prazo);
  }
}
