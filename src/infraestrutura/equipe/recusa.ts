import type { Falha } from "@/dominio/equipe/falhas";
import type { Nomeado } from "./resgate";

export type Motivo =
  | Falha
  /** Alguém apagou enquanto a pessoa editava. */
  | "apagada"
  /** Outra pessoa entrou neste aparelho depois que esta tela abriu. */
  | "outra_conta";

type Detalhes = {
  /** Onde está o que a pessoa fez. Nulo quando não havia o que perder. */
  rascunho?: Nomeado | null;
  /** Quem mudou antes, se ainda está na equipe, e quando. */
  quem?: string | null;
  quando?: string | null;
  /** Foi ela mesma: em outro celular, ou neste, numa vez em que a resposta não chegou. */
  foiEla?: boolean;
  /** O treino que está lá foi cancelado, e a pessoa não sabia. */
  cancelado?: boolean;
  /** Por que ela não pode mais, quando se sabe. */
  semPapel?: "mudou" | "saiu" | null;
};

/** O servidor não confirmou. Se a pessoa tinha feito algo, está no rascunho. */
export class NaoSubiu extends Error {
  readonly motivo: Motivo;
  readonly rascunho: Nomeado | null;
  readonly quem: string | null;
  readonly quando: string | null;
  readonly foiEla: boolean;
  readonly cancelado: boolean;
  readonly semPapel: "mudou" | "saiu" | null;

  constructor(motivo: Motivo, detalhes: Detalhes = {}) {
    const { rascunho = null, quem = null, quando = null, foiEla = false } = detalhes;
    super(motivo);
    this.motivo = motivo;
    this.rascunho = rascunho;
    this.quem = quem;
    this.quando = quando;
    this.foiEla = foiEla;
    this.cancelado = detalhes.cancelado ?? false;
    this.semPapel = detalhes.semPapel ?? null;
  }
}
