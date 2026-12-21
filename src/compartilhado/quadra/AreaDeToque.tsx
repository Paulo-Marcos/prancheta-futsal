import { useRef } from "react";
import { StyleSheet, View, type GestureResponderEvent } from "react-native";
import type { Ponto } from "@/dominio/quadra/medidas";
import { pontoDoToque } from "./enquadramento";

/** Mais do que isto entre encostar e soltar é rolagem, não resposta. */
const FOLGA_DO_DEDO = 10;

type Props = { larguraEmPixels: number; aoTocar: (ponto: Ponto) => void };

/** Recebe o toque na quadra e o devolve em metros. */
export function AreaDeToque({ larguraEmPixels, aoTocar }: Props) {
  const inicio = useRef<{ x: number; y: number } | null>(null);

  function encostar({ nativeEvent }: GestureResponderEvent) {
    inicio.current = { x: nativeEvent.pageX, y: nativeEvent.pageY };
  }

  function soltar({ nativeEvent }: GestureResponderEvent) {
    const de = inicio.current;
    inicio.current = null;
    if (!de) return;
    const arrasto = Math.hypot(nativeEvent.pageX - de.x, nativeEvent.pageY - de.y);
    if (arrasto > FOLGA_DO_DEDO) return;
    const { locationX: x, locationY: y } = nativeEvent;
    aoTocar(pontoDoToque({ x, y }, larguraEmPixels));
  }

  return (
    <View
      testID="area-de-toque"
      style={StyleSheet.absoluteFill}
      onStartShouldSetResponder={() => true}
      onResponderGrant={encostar}
      onResponderRelease={soltar}
    />
  );
}
