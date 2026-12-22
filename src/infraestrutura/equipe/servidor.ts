import { banco } from "./cliente";
import { encerrarSessao, lerConta } from "./conta";
import { criarConteudo } from "./conteudo";
import { criarEquipes } from "./equipes";

/** Tudo o que se pede ao servidor. Só `import type` fora do pacote de telas: ver `ligacao.ts`. */
export const servidor = {
  lerConta,
  encerrarSessao,
  equipes: criarEquipes(banco),
  conteudo: criarConteudo(banco),
};
export type Servidor = Pick<typeof servidor, "lerConta" | "encerrarSessao" | "conteudo"> & {
  equipes: Pick<typeof servidor.equipes, "ler">;
};
