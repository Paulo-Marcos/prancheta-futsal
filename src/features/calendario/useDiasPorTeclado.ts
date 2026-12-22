import { useEffect, useRef, useState, type ComponentRef } from "react";
import type { KeyDownEvent, View } from "react-native";
import {
  diaDaSemana,
  mesDe,
  mudarDeMes,
  somarDias,
  type Dia,
  type Mes,
} from "@/dominio/treino/dia";

type Pedido = {
  mes: Mes;
  /** Onde o Tab para neste mês, enquanto as setas não levam a outro dia. */
  inicial: Dia;
  aoTrocarMes: (mes: Mes) => void;
};

/**
 * Uma parada só do Tab no mês inteiro. Setas andam por dia e por semana, Home e End vão às pontas da
 * semana, Page Up e Page Down trocam de mês. O foco atravessa a virada do mês.
 */
export function useDiasPorTeclado({ mes, inicial, aoTrocarMes }: Pedido) {
  const dias = useRef(new Map<Dia, ComponentRef<typeof View>>());
  const [andou, setAndou] = useState<Dia | null>(null);
  const parada = andou !== null && mesDe(andou) === mes ? andou : inicial;

  // Depois de trocar o mês, o dia novo só existe quando a tela se redesenha.
  useEffect(() => {
    if (andou !== null) dias.current.get(andou)?.focus();
  }, [andou]);

  return (dia: Dia) => ({
    ref: (no: ComponentRef<typeof View> | null) => {
      if (no) dias.current.set(dia, no);
      else dias.current.delete(dia);
    },
    tabIndex: dia === parada ? (0 as const) : (-1 as const),
    onKeyDown: (evento: KeyDownEvent) => {
      const destino = DESTINO[evento.nativeEvent.key]?.(dia);
      if (destino === undefined) return;
      evento.preventDefault();
      if (mesDe(destino) !== mes) aoTrocarMes(mesDe(destino));
      setAndou(destino);
    },
  });
}

const DESTINO: Record<string, (dia: Dia) => Dia> = {
  ArrowLeft: (dia) => somarDias(dia, -1),
  ArrowRight: (dia) => somarDias(dia, 1),
  ArrowUp: (dia) => somarDias(dia, -7),
  ArrowDown: (dia) => somarDias(dia, 7),
  Home: (dia) => somarDias(dia, -diaDaSemana(dia)),
  End: (dia) => somarDias(dia, 6 - diaDaSemana(dia)),
  PageUp: (dia) => mudarDeMes(dia, -1),
  PageDown: (dia) => mudarDeMes(dia, 1),
};
