import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState } from "react-native";

export type Leitura<T extends object> = "lendo" | "falhou" | T;

type Opcoes = {
  /** Lê uma vez só: o que a pessoa está editando não pode ser trocado por baixo dela. */
  emEdicao?: boolean;
};

/**
 * O que está guardado no aparelho, relido sempre que a tela, a aba do navegador ou o app volta a
 * aparecer: outra tela ou outra aba pode tê-lo mudado. `buscar` precisa ser sempre a mesma função.
 */
export function useLeitura<T extends object>(
  buscar: () => Promise<T>,
  { emEdicao = false }: Opcoes = {},
) {
  const [leitura, setLeitura] = useState<Leitura<T>>("lendo");

  const ler = useCallback(() => {
    let vale = true;
    buscar().then(
      (lido) => vale && setLeitura(lido),
      // Reler e falhar não apaga da tela o que já se leu.
      () => vale && setLeitura((antes) => (typeof antes === "object" ? antes : "falhou")),
    );
    return () => {
      vale = false;
    };
  }, [buscar]);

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

  /** Depois de gravar, a tela mostra o que ficou guardado. Devolve o que recebeu. */
  async function relerSe(guardou: boolean): Promise<boolean> {
    if (guardou) ler();
    return guardou;
  }

  return { leitura, relerSe, reler: () => void ler() };
}
