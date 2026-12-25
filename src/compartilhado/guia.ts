import type { ReactNode } from "react";
import type { Desenho, Posicao } from "@/dominio/jogada/jogada";
import type { Resposta } from "@/dominio/jogada/treinarPosicao";
import type { Ponto } from "@/dominio/quadra/medidas";

export type Modo = "aprender" | "treinar";

/**
 * Presente no tutorial: Aprender e Treinar são estes mesmos, sem a aba de Opções e com as frases dele. O
 * botão que a pessoa deve tocar ganha destaque.
 */
export type Guia = {
  /** Por onde se entra. */
  modo: Modo;
  /** Quem veio pelo teclado segue do botão principal. */
  comFoco: boolean;
  posicao: Posicao;
  topo: (modo: Modo) => ReactNode;
  /** No lugar de "Quando usar". */
  inicio: { titulo: string; texto: string };
  /** Embaixo de "Para onde você vai?". */
  pergunta: string;
  /** O que cada resposta ensina, no lugar do texto do passo. */
  explicar: (resposta: Resposta, semToque: boolean) => string;
  /** Tudo o que `explicar` pode dizer, para o texto já nascer com lugar. */
  explicacoes: readonly string[];
  /** A pessoa passou de Aprender a Treinar. */
  aoTreinar: () => void;
  /** Respondeu o último passo. */
  aoAcabar: () => void;
  /** No lugar do resultado. */
  fim: (peloTeclado: boolean) => ReactNode;
};

/** Presente no tutorial: o editor com uma tarefa só, montar o primeiro passo. */
export type Tarefa = {
  topo: ReactNode;
  /** A posição inicial, ainda sem passo. */
  inicio: Desenho;
  voce: Posicao;
  /** Para onde a mão aponta. */
  rumo: Ponto;
  /** Quem recebe o passe. */
  recebe: Posicao;
  /** Quem veio pelo teclado começa na peça. */
  comFoco: boolean;
  aoConcluir: (desenho: Desenho, peloTeclado: boolean) => void;
};
