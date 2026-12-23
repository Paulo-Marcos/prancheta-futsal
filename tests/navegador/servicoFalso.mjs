// O login do Google e a API do Supabase, falsos e nesta máquina: o banco é o dos testes, com as
// permissões de verdade. Confere o que o app não pode deixar escapar para eles.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { criarApi } from "../equipe/apoio/api.mjs";

const CODIGO_DO_CONVITE = /[0-9a-f]{64}/;

export async function subirServicoFalso(porta, site) {
  const api = await criarApi();
  const pessoas = new Map();
  /** As idas ao Google que ainda não voltaram, pelo código que ele devolve. */
  const idas = new Map();
  /** Endereço de cada pedido, para provar o que nunca passou por eles. */
  const pedidos = [];
  let atraso = 0;
  /** As respostas que só saem quando a prova soltar. */
  let presas = null;
  /** De quem é cada chave de renovar. A usada ainda serve, como no servidor por alguns segundos. */
  const renovacoes = new Map();
  let renova = false;

  const servidor = createServer(async (pedido, resposta) => {
    const url = new URL(pedido.url, `http://127.0.0.1:${porta}`);
    pedidos.push(`${pedido.method} ${pedido.url} ${pedido.headers.referer ?? ""}`);
    let texto = "";
    for await (const pedaco of pedido) texto += pedaco;
    if (atraso) await new Promise((pronto) => setTimeout(pronto, atraso));
    // A pergunta que o navegador faz antes do pedido passa: preso fica o pedido.
    if (pedido.method !== "OPTIONS" && presas?.quais.test(url.pathname)) {
      const { pathname } = url;
      const noAr = () => !resposta.destroyed;
      await new Promise((soltar) => presas.respostas.push({ pathname, noAr, soltar }));
    }
    const responder = (status, corpo, cabecalhos) => {
      resposta.writeHead(status, {
        "content-type": "application/json",
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*, authorization",
        "access-control-allow-methods": "*",
        "access-control-expose-headers": "Content-Range",
        ...cabecalhos,
      });
      resposta.end(corpo === undefined ? undefined : JSON.stringify(corpo));
    };
    if (pedido.method === "OPTIONS") return responder(204);
    const corpo = texto ? JSON.parse(texto) : undefined;
    if (url.pathname === "/auth/v1/authorize") return abrirGoogle(url, resposta);
    if (url.pathname === "/escolher") return voltarAoApp(url, resposta);
    if (url.pathname === "/auth/v1/token") return darSessao(url, corpo, responder);
    if (url.pathname === "/auth/v1/logout") return responder(204);
    const cabecalhos = new Headers(pedido.headers);
    assert.ok(cabecalhos.get("apikey"), "pedido sem a chave pública");
    const saida = await api.atender({
      metodo: pedido.method,
      url,
      cabecalhos,
      corpo,
    });
    return responder(saida.status, saida.corpo, saida.cabecalhos);
  });

  function abrirGoogle(url, resposta) {
    const volta = url.searchParams.get("redirect_to");
    assert.ok(volta.startsWith(`${site}/`), `volta para fora do site: ${volta}`);
    assert.equal(url.searchParams.get("code_challenge_method"), "s256");
    const ida = new URLSearchParams({ volta, desafio: url.searchParams.get("code_challenge") });
    const opcoes = [...pessoas.keys(), ""].map(
      (nome) => `<p><a href="/escolher?${ida}&nome=${nome}">${nome || "Cancelar"}</a></p>`,
    );
    resposta.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    resposta.end(`<!doctype html><title>Google falso</title>${opcoes.join("")}`);
  }

  function voltarAoApp(url, resposta) {
    const { volta, desafio, nome } = Object.fromEntries(url.searchParams);
    const destino = new URL(volta);
    if (nome) {
      const codigo = randomUUID();
      idas.set(codigo, { desafio, pessoa: pessoas.get(nome) });
      destino.searchParams.set("code", codigo);
    } else {
      // O Supabase escreve a recusa nos dois lugares.
      const recusa = { error: "access_denied", error_description: "The user denied" };
      destino.search = new URLSearchParams(recusa);
      destino.hash = new URLSearchParams(recusa);
    }
    resposta.writeHead(302, { location: destino.href }).end();
  }

  function darSessao(url, corpo, responder) {
    if (url.searchParams.get("grant_type") !== "pkce") {
      const pessoa = renova ? renovacoes.get(corpo.refresh_token) : undefined;
      if (pessoa) return responder(200, montarSessao(pessoa));
      return responder(400, {
        error_code: "refresh_token_not_found",
        msg: "Refresh Token Not Found",
      });
    }
    const ida = idas.get(corpo.auth_code);
    idas.delete(corpo.auth_code);
    const desafio = createHash("sha256").update(corpo.code_verifier).digest("base64url");
    if (ida?.desafio !== desafio)
      return responder(400, { error_code: "bad_code_verifier", msg: "não" });
    return responder(200, montarSessao(ida.pessoa));
  }

  function montarSessao(pessoa) {
    const { id, nome, email, chave } = pessoa;
    const renovacao = randomUUID();
    renovacoes.set(renovacao, pessoa);
    return {
      access_token: chave,
      token_type: "bearer",
      expires_in: 3600,
      refresh_token: renovacao,
      provider_token: "segredo-do-google",
      user: {
        id,
        aud: "authenticated",
        email,
        user_metadata: { full_name: nome },
        app_metadata: {},
      },
    };
  }

  await new Promise((pronto) => servidor.listen(porta, "127.0.0.1", pronto));
  return {
    api,
    pedidos,
    /** Uma conta que o Google falso oferece. */
    async cadastrar(nome) {
      const pessoa = await api.cadastrar(nome);
      pessoas.set(nome, pessoa);
      return pessoa;
    },
    /** Cada resposta. */
    demorar(ms) {
      atraso = ms;
    },
    /**
     * As respostas destes endereços esperam, em vez de demorar um tempo fixo: a prova anda no passo da
     * máquina. `noAr` diz de quais o app ainda espera a resposta; ele desiste depois de 15 s.
     */
    segurar(quais) {
      const respostas = [];
      presas = { quais, respostas };
      return {
        noAr: () => respostas.filter((presa) => presa.noAr()).map(({ pathname }) => pathname),
        soltar() {
          if (presas?.respostas === respostas) presas = null;
          for (const { soltar } of respostas.splice(0)) soltar();
        },
      };
    },
    /** Sem isto, toda sessão vencida é recusada. */
    renovar(sim) {
      renova = sim;
    },
    /** Endereços em que um código de convite apareceu: tem de ser nenhum. */
    acharVazamentos: () => pedidos.filter((pedido) => CODIGO_DO_CONVITE.test(pedido)),
    async parar() {
      servidor.closeAllConnections();
      await new Promise((pronto) => servidor.close(pronto));
      await api.fechar();
    },
  };
}
