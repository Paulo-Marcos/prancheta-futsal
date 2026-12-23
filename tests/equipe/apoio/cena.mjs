// Pessoas com aparelhos de verdade, menos a tela: o app de cada uma contra o banco dos testes, e uma
// rede que se corta antes do pedido chegar ou antes de a resposta voltar.
import assert from "node:assert/strict";
import { setImmediate as respirar } from "node:timers/promises";
import { PostgrestClient } from "@supabase/postgrest-js";
import { criarFetch } from "./api.mjs";
import { criarEquipes, ligarAparelho, recusar as recusarPedido } from "./doApp.mjs";

process.env.EXPO_PUBLIC_SUPABASE_URL = "https://banco.test";
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "teste";

const SESSAO = "prancheta:equipe:sessao";

export const valorDe = (resposta) => {
  assert.ok("valor" in resposta, `falhou: ${resposta.falha}`);
  return resposta.valor;
};

export async function montarAparelho(api, pessoaInicial) {
  const app = await ligarAparelho();
  /** Quem está dentro é quem a sessão do aparelho diz, como no login de verdade. */
  const conhecidas = new Map();
  async function porASessao(pessoa) {
    conhecidas.set(pessoa.id, pessoa);
    app.memoria.porDireto(SESSAO, JSON.stringify({ user: { id: pessoa.id } }));
  }
  async function lerQuemEstaDentro() {
    const sessao = JSON.parse((await app.memoria.getItem(SESSAO)) ?? "null");
    return conhecidas.get(sessao?.user.id) ?? null;
  }
  await porASessao(pessoaInicial);
  /** "nada" chega; "sem resposta" chega e grava, mas o aparelho não fica sabendo. */
  let rede = "boa";
  const pedidos = [];
  let noMeio = null;

  const buscarComo = (esperada) => async (alvo, opcoes) => {
    // Como `buscarComoAPessoa`, que cliente.test.ts prova com o login de verdade.
    const pessoa = await lerQuemEstaDentro();
    if (esperada && pessoa?.id !== esperada) {
      return recusarPedido(pessoa ? "outra_conta" : "entre_de_novo");
    }
    pedidos.push(new URL(alvo).pathname.split("/").at(-1));
    if (rede === "fora") throw new TypeError("Failed to fetch");
    await noMeio?.(pedidos.at(-1));
    const resposta = await criarFetch(api, pessoa.chave)(alvo, opcoes);
    if (rede === "sem resposta") throw new TypeError("Failed to fetch");
    return resposta;
  };
  const abrirBanco = (esperada) =>
    new PostgrestClient("https://banco.test/rest/v1", {
      schema: "prancheta",
      fetch: buscarComo(esperada),
      retry: false,
    });
  const servidor = {
    async lerConta() {
      const pessoa = await lerQuemEstaDentro();
      return { valor: pessoa && { pessoaId: pessoa.id, nome: pessoa.nome, email: pessoa.email } };
    },
    async encerrarSessao() {
      await app.doAparelho.apagarDaSessao();
      return true;
    },
    equipes: {
      ...criarEquipes(abrirBanco()),
      // Como em servidor.ts: a leitura que fica no aparelho é de uma pessoa só.
      ler: (pessoaId) => criarEquipes(abrirBanco(pessoaId)).ler(pessoaId),
    },
    conteudoDe: (pessoaId) => app.conteudo.criarConteudo(abrirBanco(pessoaId)),
  };
  app.ligacao.ligarServidor(async () => servidor);

  return {
    ...app,
    servidor,
    pedidos,
    mudarRede: (nova) => void (rede = nova),
    /** Roda antes de cada pedido chegar ao banco. */
    entrarNoMeio: (fazer) => void (noMeio = fazer),
    /** Outra aba trocou de conta, e esta ainda não sabe. */
    trocarSessao: porASessao,
    async entrar(pessoa) {
      await porASessao(pessoa);
      const equipes = valorDe(await servidor.equipes.ler(pessoa.id));
      await app.lugar.guardarMinhas({ pessoaId: pessoa.id, equipes });
    },
    /** Como abrir o app de novo: busca no servidor e devolve o que a tela mostra. */
    async verTaticas(procurado) {
      app.atualizacao.contarGravacao();
      await app.leitura.atualizarOLugar();
      return app.leitura.lerTaticasDoLugar(procurado);
    },
    async verTreinos(procurado) {
      app.atualizacao.contarGravacao();
      await app.leitura.atualizarOLugar();
      return app.leitura.lerTreinosDoLugar(procurado);
    },
  };
}

/** A recusa que a tela recebe, com o motivo esperado. */
export async function recusar(pedir, motivo) {
  let recusa = null;
  await pedir.catch((erro) => (recusa = erro));
  await respirar();
  assert.equal(recusa?.motivo, motivo, recusa?.stack);
  return recusa;
}
