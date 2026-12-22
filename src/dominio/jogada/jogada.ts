import type { Parte, Ponto } from "../quadra/medidas";

/** Versão do formato gravado. Mudou o formato, sobe o número e migra na leitura. */
export const VERSAO_DO_DESENHO = 1;

export const POSICOES = ["F", "D", "E", "P"] as const;
export type Posicao = (typeof POSICOES)[number];

export const NOME_DA_POSICAO: Record<Posicao, string> = {
  F: "fixo",
  D: "ala direita",
  E: "ala esquerda",
  P: "pivô",
};

/** Nossos atletas, o nosso goleiro, os adversários e o goleiro deles. */
export const PECAS = [...POSICOES, "G", "X1", "X2", "X3", "X4", "GA"] as const;
export type Peca = (typeof PECAS)[number];

/** A bola está com uma peça ou solta num ponto (chute, lançamento). */
export type Bola = Peca | Ponto;

export type Movimento = {
  ate: Ponto;
  /** Ponto de controle da curva: por onde a corrida passa. */
  via?: Ponto;
};

export type Passo = {
  texto: string;
  movimentos: Partial<Record<Peca, Movimento>>;
  bola: Bola;
  /** Quem está parado bloqueando a passagem de um marcador. */
  bloqueio?: Posicao;
};

export type Desenho = {
  versao: typeof VERSAO_DO_DESENHO;
  /** Sem ela é o ataque, como em todo desenho de antes de haver escolha. */
  parte?: Parte;
  inicio: { pecas: Partial<Record<Peca, Ponto>>; bola: Bola };
  passos: Passo[];
};

export type Variante = {
  id: string;
  nome: string;
  /** O que a defesa faz para esta variante ser a escolha certa. */
  quandoUsar: string;
  desenho: Desenho;
};

export function parteDe({ parte }: Pick<Desenho, "parte">): Parte {
  return parte ?? "ataque";
}

export function ehAdversario(peca: Peca): boolean {
  return peca === "GA" || peca.startsWith("X");
}

/** No ataque a bola é sempre nossa. Onde se defende, ela começa com o adversário e passa por ele. */
export function podeTerABola(desenho: Desenho, peca: Peca): boolean {
  return parteDe(desenho) !== "ataque" || !ehAdversario(peca);
}

/**
 * Quem pode receber de quem está com a bola. Nossa equipe não passa para o goleiro adversário:
 * o que vai na direção dele é chute, e na quadra inteira ele cobre o gol todo para o dedo.
 */
export function podeReceber(desenho: Desenho, quemPassa: Bola | null, peca: Peca): boolean {
  const eNossa = typeof quemPassa === "string" && !ehAdversario(quemPassa);
  return podeTerABola(desenho, peca) && !(eNossa && peca === "GA");
}

export function ehPosicao(peca: string): peca is Posicao {
  return (POSICOES as readonly string[]).includes(peca);
}
