import { useCallback } from "react";
import { useGuarda } from "@/compartilhado/lugar/useGuarda";
import { useLeitura, type Leitura as LeituraDe } from "@/compartilhado/useLeitura";
import type { Treino } from "@/dominio/treino/treino";
import { treinosDoLugar } from "@/infraestrutura/equipe/doLugar";
import type { TreinosGuardados } from "@/infraestrutura/aparelho/treinos";
import { atualizarOLugar, lerTreinosDoLugar } from "@/infraestrutura/equipe/lerDoLugar";

export type Leitura = LeituraDe<TreinosGuardados>;

type Opcoes = {
  /** Não troca por baixo o que a pessoa está editando. */
  emEdicao?: boolean;
  /** O treino que o endereço pede: se está em outro lugar da pessoa, ela passa para lá. */
  id?: string;
};

/** Os treinos do lugar em que a pessoa está. */
export function useTreinosGuardados({ emEdicao, id }: Opcoes = {}) {
  const buscar = useCallback(
    () => lerTreinosDoLugar(id === undefined ? undefined : { tipo: "treino", id }),
    [id],
  );
  const { leitura, relerSe, reler } = useLeitura(buscar, {
    emEdicao,
    atualizar: emEdicao ? undefined : atualizarOLugar,
  });
  const lugar = typeof leitura === "string" ? null : leitura.lugar;
  const noLugar = treinosDoLugar(lugar?.equipe?.id ?? null);
  const { guardar, rascunhoDe } = useGuarda({
    tipo: "treino",
    lugar,
    guardarNoLugar: noLugar.guardar,
  });
  return {
    leitura,
    /** Nulo para quem não tem equipe. */
    lugar,
    /** Diz se guardou. */
    criar: async (treino: Treino) => relerSe(await noLugar.criar(treino)),
    /** O que a pessoa editou, a partir do que ela abriu. Diz se guardou. */
    guardar,
    rascunhoDe,
    /** Muda só o que `mudar` muda, em cima do que está guardado agora. Diz se guardou. */
    mudar: async (treino: Treino, mudar: (guardado: Treino) => Treino) =>
      relerSe(await noLugar.mudar(treino, mudar)),
    tentarDeNovo: reler,
  };
}
