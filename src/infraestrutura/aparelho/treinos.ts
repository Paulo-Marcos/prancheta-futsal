import { ehTreinoDeVersaoFutura, lerTreino } from "@/dominio/treino/lerTreino";
import type { Treino } from "@/dominio/treino/treino";
import { criarDeposito, type Registros } from "./registros";

export type TreinosGuardados = Registros<Treino>;

/** O que a tela precisa de quem guarda treinos. O banco entra no lugar do aparelho por aqui. */
export type RepositorioDeTreinos = {
  /** Falha quando não dá para ler nada, para ninguém confundir com "nenhum treino". */
  ler: () => Promise<TreinosGuardados>;
  /** Diz se guardou. */
  guardar: (treino: Treino) => Promise<boolean>;
};

export const treinosNoAparelho: RepositorioDeTreinos = criarDeposito(
  "prancheta:treino:",
  lerTreino,
  ehTreinoDeVersaoFutura,
);
