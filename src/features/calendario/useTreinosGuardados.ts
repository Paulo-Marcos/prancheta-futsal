import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState } from "react-native";
import {
  mudarTreino,
  treinosNoAparelho,
  type TreinosGuardados,
} from "@/infraestrutura/aparelho/treinos";
import type { Treino } from "@/dominio/treino/treino";

export type Leitura = "lendo" | "falhou" | TreinosGuardados;

type Opcoes = {
  /** Lê uma vez só: o que a pessoa está editando não pode ser trocado por baixo dela. */
  emEdicao?: boolean;
};

/**
 * Os treinos da pessoa, relidos sempre que a tela, a aba do navegador ou o app volta a aparecer: outra
 * tela ou outra aba pode tê-los mudado.
 */
export function useTreinosGuardados({ emEdicao = false }: Opcoes = {}) {
  const [leitura, setLeitura] = useState<Leitura>("lendo");

  const ler = useCallback(() => {
    let vale = true;
    treinosNoAparelho.ler().then(
      (guardados) => vale && setLeitura(guardados),
      // Reler e falhar não apaga da tela o que já se leu.
      () => vale && setLeitura((antes) => (typeof antes === "object" ? antes : "falhou")),
    );
    return () => {
      vale = false;
    };
  }, []);

  const acompanhar = useCallback(() => {
    let largar = ler();
    if (emEdicao) return largar;
    const volta = AppState.addEventListener("change", (estado) => {
      if (estado !== "active") return;
      largar();
      largar = ler();
    });
    return () => {
      largar();
      volta.remove();
    };
  }, [ler, emEdicao]);
  useFocusEffect(acompanhar);

  async function relerSe(guardou: boolean): Promise<boolean> {
    if (guardou) ler();
    return guardou;
  }

  return {
    leitura,
    /** Diz se guardou. */
    guardar: async (treino: Treino) => relerSe(await treinosNoAparelho.guardar(treino)),
    /** Muda só o que `mudar` muda, em cima do que está guardado agora. Diz se guardou. */
    mudar: async (treino: Treino, mudar: (guardado: Treino) => Treino) =>
      relerSe(await mudarTreino(treino, mudar)),
    tentarDeNovo: () => void ler(),
  };
}
