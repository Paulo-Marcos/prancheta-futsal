import { bancoDe } from "./cliente";
import { encerrarSessao, lerConta } from "./conta";
import { criarConteudo } from "./conteudo";
import { criarEquipes } from "./equipes";

/** Tudo o que se pede ao servidor. Só `import type` fora do pacote de telas: ver `ligacao.ts`. */
export const servidor = {
  lerConta,
  encerrarSessao,
  // Em nome de uma pessoa só: o que uma fez não vai para a equipe como se fosse de outra, e o que uma lê
  // não fica no aparelho como se fosse da outra.
  equipes: { ler: (pessoaId: string) => criarEquipes(bancoDe(pessoaId)).ler(pessoaId) },
  conteudoDe: (pessoaId: string) => criarConteudo(bancoDe(pessoaId)),
};
export type Servidor = typeof servidor;
