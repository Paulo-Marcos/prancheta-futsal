import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";

export type Leitura<T extends object> = "lendo" | "falhou" | T;

type Opcoes = {
  /** Lê uma vez só: o que a pessoa está editando não pode ser trocado por baixo dela. */
  emEdicao?: boolean;
};

/**
 * O que está guardado no aparelho ou na equipe, relido sempre que a tela, a aba do navegador ou o app
 * volta a aparecer: outra tela ou outra aba pode tê-lo mudado. `buscar` precisa ser sempre a mesma
 * função.
 */
export function useLeitura<T extends object>(
  buscar: () => Promise<T>,
  { emEdicao = false }: Opcoes = {},
) {
  const [leitura, setLeitura] = useState<Leitura<T>>("lendo");
  /** Só a última leitura pedida vale: uma antiga que chegue depois mostraria o que já mudou. */
  const vez = useRef(0);

  const ler = useCallback(async () => {
    const minha = ++vez.current;
    try {
      const lido = await buscar();
      if (minha === vez.current) setLeitura(lido);
    } catch {
      // Reler e falhar não apaga da tela o que já se leu.
      if (minha === vez.current) {
        setLeitura((antes) => (typeof antes === "object" ? antes : "falhou"));
      }
    }
  }, [buscar]);

  const acompanhar = useCallback(() => {
    const largar = () => void vez.current++;
    void ler();
    if (emEdicao) return largar;
    const volta = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void ler();
    });
    return () => {
      largar();
      volta.remove();
    };
  }, [ler, emEdicao]);
  useFocusEffect(acompanhar);

  /** Depois de gravar, a tela mostra o que ficou guardado. Devolve o que recebeu. */
  async function relerSe(guardou: boolean): Promise<boolean> {
    if (guardou) void ler();
    return guardou;
  }

  /** Termina quando a tela já mostra o que leu. */
  return { leitura, relerSe, reler: ler };
}
