import {
  mudarTreino,
  treinosNoAparelho,
  type TreinosGuardados,
} from "@/infraestrutura/aparelho/treinos";
import { useLeitura, type Leitura as LeituraDe } from "@/compartilhado/useLeitura";
import type { Treino } from "@/dominio/treino/treino";

export type Leitura = LeituraDe<TreinosGuardados>;

/** Os treinos da pessoa. */
export function useTreinosGuardados(opcoes?: Parameters<typeof useLeitura>[1]) {
  const { leitura, relerSe, reler } = useLeitura(treinosNoAparelho.ler, opcoes);
  return {
    leitura,
    /** Diz se guardou. */
    guardar: async (treino: Treino) => relerSe(await treinosNoAparelho.guardar(treino)),
    /** Muda só o que `mudar` muda, em cima do que está guardado agora. Diz se guardou. */
    mudar: async (treino: Treino, mudar: (guardado: Treino) => Treino) =>
      relerSe(await mudarTreino(treino, mudar)),
    tentarDeNovo: reler,
  };
}
