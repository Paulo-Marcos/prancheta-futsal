import { useRef, type ComponentRef } from "react";
import type { KeyDownEvent, View } from "react-native";

type Grupo<T> = {
  valores: readonly T[];
  escolhido: T | null;
  aoEscolher: (valor: T) => void;
  /** Presente quando a escolha é opcional: tocar na marcada a desmarca. */
  aoDesmarcar?: () => void;
};

/**
 * O que cada opção de um grupo (radio ou aba) precisa para obedecer ao teclado: uma parada só do
 * Tab, setas que andam e escolhem, Espaço que escolhe. Tocar na que já está marcada só a desmarca
 * se a escolha for opcional.
 */
export function useOpcoesPorTeclado<T>(grupo: Grupo<T>) {
  const { valores, escolhido, aoEscolher, aoDesmarcar } = grupo;
  const opcoes = useRef<(ComponentRef<typeof View> | null)[]>([]);
  const parada = Math.max(0, valores.indexOf(escolhido as T));

  function escolher(indice: number) {
    const valor = valores[indice] as T;
    if (valor !== escolhido) aoEscolher(valor);
    else aoDesmarcar?.();
  }

  return (indice: number) => ({
    ref: (opcao: ComponentRef<typeof View> | null) => {
      opcoes.current[indice] = opcao;
    },
    tabIndex: indice === parada ? (0 as const) : (-1 as const),
    onPress: () => escolher(indice),
    onKeyDown: (evento: KeyDownEvent) => {
      const passo = PASSO_DA_TECLA[evento.nativeEvent.key];
      if (passo === undefined) return;
      evento.preventDefault();
      const destino = (indice + passo + valores.length) % valores.length;
      opcoes.current[destino]?.focus();
      escolher(destino);
    },
  });
}

const PASSO_DA_TECLA: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
  " ": 0,
};
