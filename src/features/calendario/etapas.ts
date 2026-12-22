export type Etapa = "dados" | "roteiro";

/** O que está aberto por cima de uma etapa. */
export type Folha =
  | "dia"
  | "comeca"
  | "termina"
  | "atividade"
  /** Táticas marcadas que ainda não entraram no roteiro. */
  | "marcadas"
  | { item: string }
  | null;
