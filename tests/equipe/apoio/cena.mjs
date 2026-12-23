// Pessoas com aparelhos de verdade, menos a tela: o app de cada uma contra o banco dos testes, e uma
// rede que se corta antes do pedido chegar ou antes de a resposta voltar.
import assert from "node:assert/strict";
import { setImmediate as respirar } from "node:timers/promises";
import { PostgrestClient } from "@supabase/postgrest-js";
import { criarFetch } from "./api.mjs";
import { criarEquipes, ligarAparelho } from "./doApp.mjs";

process.env.EXPO_PUBLIC_SUPABASE_URL = "https://banco.test";
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "teste";

export const valorDe = (resposta) => {
  assert.ok("valor" in resposta, `falhou: ${resposta.falha}`);
  return resposta.valor;
};

export async function montarAparelho(api, pessoaInicial) {
  const app = await ligarAparelho();
  let pessoa = pessoaInicial;
  /** "nada" chega; "sem resposta" chega e grava, mas o aparelho não fica sabendo. */
  let rede = "boa";
  const pedidos = [];
  let noMeio = null;

  const fetch = async (alvo, opcoes) => {
    pedidos.push(new URL(alvo).pathname.split("/").at(-1));
    if (rede === "fora") throw new TypeError("Failed to fetch");
    await noMeio?.(pedidos.at(-1));
    const resposta = await criarFetch(api, pessoa.chave)(alvo, opcoes);
    if (rede === "sem resposta") throw new TypeError("Failed to fetch");
    return resposta;
  };
  const banco = new PostgrestClient("https://banco.test/rest/v1", {
    schema: "prancheta",
    fetch,
    retry: false,
  });
  const servidor = {
    lerConta: async () => ({
      valor: pessoa && { pessoaId: pessoa.id, nome: pessoa.nome, email: pessoa.email },
    }),
    async encerrarSessao() {
      await app.doAparelho.apagarDaSessao();
      pessoa = null;
      return true;
    },
    equipes: criarEquipes(banco),
    conteudo: app.conteudo.criarConteudo(banco),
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
    trocarSessao: (outra) => void (pessoa = outra),
    async entrar(outra) {
      pessoa = outra;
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
