import type { Equipe } from "@/dominio/equipe/equipe";
import { ler } from "../aparelho/memoria";
import { PREFIXO_DA_CONTA } from "./daConta";

/**
 * As equipes da pessoa, como o aparelho sabe: a primeira tela não espera a internet nem o código que
 * fala com o banco (ADR 0009). É o que se lê na abertura de todo mundo, para saber se há equipe aqui;
 * o resto só vem se houver.
 */
export const CHAVE_DAS_EQUIPES = `${PREFIXO_DA_CONTA}minhas`;
export const CHAVE_DA_SAIDA = `${PREFIXO_DA_CONTA}saida`;

export type Minhas = { pessoaId: string; equipes: readonly Equipe[] };

/** Nula para quem não entrou. */
export const lerMinhas = () => lerGuardado<Minhas>(CHAVE_DAS_EQUIPES);

export async function lerGuardado<T>(chave: string): Promise<T | null> {
  try {
    return JSON.parse((await ler(chave)) ?? "null") as T | null;
  } catch {
    return null;
  }
}

export type Saida = {
  equipe: string;
} & (
  | {
      motivo: "saiu";
      /** Nomes do que passou para "Só neste celular". */
      resgatados: string[];
    }
  | {
      motivo: "entre de novo";
      /** Nomes do que a equipe ainda não viu, e só vai para ela com a pessoa dentro. */
      esperando: string[];
    }
);

export const lerSaida = () => lerGuardado<Saida>(CHAVE_DA_SAIDA);
