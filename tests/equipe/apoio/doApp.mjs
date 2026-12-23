// O código do app que fala com o banco, rodando no Node. O empacotador completa o ".ts" e o "@/" dos
// caminhos; aqui, quem completa é isto.
import { registerHooks } from "node:module";

const SRC = new URL("../../../src/", import.meta.url).href;

registerHooks({
  resolve(caminho, contexto, seguir) {
    const doApp = caminho.startsWith("@/") ? SRC + caminho.slice(2) : caminho;
    const local = doApp !== caminho || caminho.startsWith(".");
    return seguir(local && !/\.\w+$/.test(caminho) ? `${doApp}.ts` : doApp, contexto);
  },
});

export const { criarEquipes } = await import(`${SRC}infraestrutura/equipe/equipes.ts`);
export const { CODIGOS_DO_BANCO } = await import(`${SRC}dominio/equipe/falhas.ts`);
