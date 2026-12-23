import { banco, bancoDe } from "./cliente";
import { encerrarSessao, lerConta } from "./conta";
import { criarConteudo } from "./conteudo";
import { criarEquipes } from "./equipes";

/** Tudo o que se pede ao servidor. Só `import type` fora do pacote de telas: ver `ligacao.ts`. */
export const servidor = {
  lerConta,
  encerrarSessao,
  equipes: criarEquipes(banco),
  /** Em nome de uma pessoa só: o que uma fez não vai para a equipe como se fosse de outra. */
  conteudoDe: (pessoaId: string) => criarConteudo(bancoDe(pessoaId)),
};
export type Servidor = Pick<typeof servidor, "lerConta" | "encerrarSessao" | "conteudoDe"> & {
  equipes: Pick<typeof servidor.equipes, "ler">;
};
