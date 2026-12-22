import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { treinosNoAparelho, type TreinosGuardados } from "@/infraestrutura/aparelho/treinos";
import type { Treino } from "@/dominio/treino/treino";

export type Leitura = "lendo" | "falhou" | TreinosGuardados;

/** Os treinos da pessoa, relidos sempre que a tela volta a aparecer: outra pode tê-los mudado. */
export function useTreinosGuardados() {
  const [leitura, setLeitura] = useState<Leitura>("lendo");

  const ler = useCallback(() => {
    let vale = true;
    treinosNoAparelho.ler().then(
      (guardados) => vale && setLeitura(guardados),
      () => vale && setLeitura("falhou"),
    );
    return () => {
      vale = false;
    };
  }, []);
  useFocusEffect(ler);

  return {
    leitura,
    /** Diz se guardou. */
    async guardar(treino: Treino): Promise<boolean> {
      const guardou = await treinosNoAparelho.guardar(treino);
      if (guardou) ler();
      return guardou;
    },
    tentarDeNovo: () => void ler(),
  };
}
