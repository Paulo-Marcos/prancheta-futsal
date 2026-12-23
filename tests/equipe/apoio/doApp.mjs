// O código do app que fala com o banco, rodando no Node. O empacotador completa o ".ts" e o "@/" dos
// caminhos; aqui, quem completa é isto.
import { registerHooks } from "node:module";

const SRC = new URL("../../../src/", import.meta.url).href;
/** O que o app pede ao celular, e aqui é de mentira. */
const MEMORIA = new URL("./memoria.mjs", import.meta.url).href;
const DO_CELULAR = {
  "@react-native-async-storage/async-storage": MEMORIA,
  "react-native": new URL("./reactNative.mjs", import.meta.url).href,
};

registerHooks({
  resolve(caminho, contexto, seguir) {
    // Cada aparelho tem o app dele, com a memória dele: o mesmo arquivo, carregado outra vez.
    const aparelho = contexto.parentURL?.match(/\?aparelho=\d+$/)?.[0];
    if (aparelho && DO_CELULAR[caminho]) return seguir(DO_CELULAR[caminho] + aparelho, contexto);
    const doApp = caminho.startsWith("@/") ? SRC + caminho.slice(2) : caminho;
    const local =
      doApp !== caminho || (caminho.startsWith(".") && contexto.parentURL?.startsWith(SRC));
    const inteiro = local && !/\.\w+$/.test(caminho) ? `${doApp}.ts` : doApp;
    if (!local || !aparelho) return seguir(inteiro, contexto);
    const achado = seguir(inteiro, contexto);
    return { ...achado, url: achado.url + aparelho };
  },
});

let aparelhos = 0;
/** O que as telas chamam, num aparelho que ninguém mais usa. */
export async function ligarAparelho() {
  aparelhos++;
  const abrir = (nome) => import(`${SRC}infraestrutura/${nome}.ts?aparelho=${aparelhos}`);
  const nomes = {
    atualizacao: "equipe/atualizar",
    conteudo: "equipe/conteudo",
    copia: "equipe/copia",
    copiasSemLugar: "equipe/copiasSemLugar",
    daConta: "equipe/daConta",
    doAparelho: "equipe/oQueFicaNoAparelho",
    estudos: "equipe/estudos",
    gravacao: "equipe/gravar",
    leitura: "equipe/lerDoLugar",
    levar: "equipe/levar",
    ligacao: "equipe/ligacao",
    lugar: "equipe/lugar",
    porLugar: "equipe/doLugar",
    rascunhos: "equipe/rascunhos",
    resgate: "equipe/resgate",
    taticas: "aparelho/taticas",
    treinos: "aparelho/treinos",
  };
  const partes = await Promise.all(Object.values(nomes).map(abrir));
  const { default: memoria } = await import(`${MEMORIA}?aparelho=${aparelhos}`);
  return { memoria, ...Object.fromEntries(Object.keys(nomes).map((nome, i) => [nome, partes[i]])) };
}

export const { criarEquipes } = await import(`${SRC}infraestrutura/equipe/equipes.ts`);
export const { recusar } = await import(`${SRC}infraestrutura/equipe/respostas.ts`);
export const { escreverLink } = await import(`${SRC}dominio/link/link.ts`);
export const { LIMITES } = await import(`${SRC}dominio/tatica/limites.ts`);
export const { LIMITES_DO_TREINO } = await import(`${SRC}dominio/treino/limites.ts`);
export const { CODIGOS_DO_BANCO } = await import(`${SRC}dominio/equipe/falhas.ts`);
