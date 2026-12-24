import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import { FaltouParte } from "./lugar/pacote";

/** "faltou parte" é quando há uma equipe aqui e o código dela não chegou. */
export type Leitura<T extends object> = "lendo" | "falhou" | "faltou parte" | T;

type Opcoes = {
  /** Lê uma vez só: o que a pessoa está editando não pode ser trocado por baixo dela. */
  emEdicao?: boolean;
  /**
   * Busca o novo de longe, depois de a tela já mostrar o que há no aparelho. Diz se há o que reler, e
   * nunca falha. Também precisa ser sempre a mesma função.
   */
  atualizar?: () => Promise<boolean>;
};

/** As leituras das telas que a pessoa tem à frente. */
const aVista = new Set<() => Promise<void>>();

/** Para quem saiu antes de a gravação acabar: a tela aberta passa a mostrar no que ela deu. */
export function relerAsAbertas(): void {
  for (const ler of aVista) void ler();
}

/**
 * O que está guardado no aparelho ou na equipe, relido sempre que a tela, a aba do navegador ou o app
 * volta a aparecer: outra tela ou outra aba pode tê-lo mudado. `buscar` precisa ser sempre a mesma
 * função.
 */
export function useLeitura<T extends object>(
  buscar: () => Promise<T>,
  { emEdicao = false, atualizar }: Opcoes = {},
) {
  const [leitura, setLeitura] = useState<Leitura<T>>("lendo");
  /** Só a última leitura pedida vale: uma antiga que chegue depois mostraria o que já mudou. */
  const vez = useRef(0);

  const ler = useCallback(async () => {
    const minha = ++vez.current;
    const mostrar = async () => {
      try {
        const lido = await buscar();
        if (minha === vez.current) setLeitura(lido);
      } catch (falha) {
        // Reler e falhar não apaga da tela o que já se leu.
        if (minha === vez.current) {
          const motivo = falha instanceof FaltouParte ? "faltou parte" : "falhou";
          setLeitura((antes) => (typeof antes === "object" ? antes : motivo));
        }
      }
    };
    await mostrar();
    if (atualizar === undefined || minha !== vez.current) return;
    const mudou = await atualizar();
    if (mudou && minha === vez.current) await mostrar();
  }, [buscar, atualizar]);

  const acompanhar = useCallback(() => {
    const largar = () => void vez.current++;
    void ler();
    if (emEdicao) return largar;
    aVista.add(ler);
    const volta = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void ler();
    });
    return () => {
      largar();
      aVista.delete(ler);
      volta.remove();
    };
  }, [ler, emEdicao]);
  useFocusEffect(acompanhar);

  /** Depois de gravar, a tela mostra o que ficou guardado. Devolve o que recebeu. */
  async function relerSe(guardou: boolean): Promise<boolean> {
    if (guardou) void ler();
    return guardou;
  }

  /** `reler` termina quando a tela já mostra o que leu. */
  return { leitura, relerSe, reler: ler };
}
