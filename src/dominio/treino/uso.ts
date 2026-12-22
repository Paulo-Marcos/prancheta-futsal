import type { Treino } from "./treino";

/** Se uma tática está em algum treino. "sem saber" é quando há treino que este app não consegue ler. */
export type Uso = "nenhum" | "em treino" | "sem saber";

type Guardados = {
  lidos: readonly Treino[];
  /** Os que estão no aparelho e não abriram: qualquer um pode ter a tática. */
  semAbrir: number;
};

/** Treino cancelado conta: ele continua no calendário e pode voltar. */
export function acharUso(idDaTatica: string, { lidos, semAbrir }: Guardados): Uso {
  const usam = lidos.some(({ roteiro }) =>
    roteiro.some((item) => item.tipo === "tatica" && item.tatica.id === idDaTatica),
  );
  if (usam) return "em treino";
  return semAbrir > 0 ? "sem saber" : "nenhum";
}
