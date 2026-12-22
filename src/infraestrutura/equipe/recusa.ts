import type { Falha } from "@/dominio/equipe/falhas";
import type { Alvo } from "./rascunhos";

export type Motivo =
  | Falha
  /** Alguém apagou enquanto a pessoa editava. */
  | "apagada";

type Detalhes = {
  /** Onde está o que a pessoa fez. Nulo quando não havia o que perder. */
  rascunho?: (Alvo & { nome: string }) | null;
  /** Quem mudou antes, se ainda está na equipe, e quando. */
  quem?: string | null;
  quando?: string | null;
  /** Foi ela mesma: em outro celular, ou neste, numa vez em que a resposta não chegou. */
  foiEla?: boolean;
};

/** O servidor não confirmou. Se a pessoa tinha feito algo, está no rascunho. */
export class NaoSubiu extends Error {
  readonly motivo: Motivo;
  readonly rascunho: (Alvo & { nome: string }) | null;
  readonly quem: string | null;
  readonly quando: string | null;
  readonly foiEla: boolean;

  constructor(
    motivo: Motivo,
    { rascunho = null, quem = null, quando = null, foiEla = false }: Detalhes = {},
  ) {
    super(motivo);
    this.motivo = motivo;
    this.rascunho = rascunho;
    this.quem = quem;
    this.quando = quando;
    this.foiEla = foiEla;
  }
}
