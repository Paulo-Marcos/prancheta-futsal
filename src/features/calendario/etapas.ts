export type Etapa = "dados" | "roteiro";

/** O que está aberto por cima de uma etapa. */
export type Folha = "dia" | "comeca" | "termina" | "atividade" | { item: string } | null;
