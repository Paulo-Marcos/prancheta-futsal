import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import Svg from "react-native-svg";
import type { Animacao } from "@/dominio/jogada/trajetoria";
import { AMOSTRAS_POR_PASSO } from "@/dominio/jogada/trajetoria";
import { METADE_DE_ATAQUE } from "./enquadramento";

/** Lado do quadro da peça, em metros: cabe o anel de quem é você e a sombra. */
const LADO = 3.2;
const CANTO = LADO / 2;
const { x: ESQUERDA, y: TOPO } = METADE_DE_ATAQUE;

type Props = {
  amostras: Pick<Animacao, "x" | "y">;
  /** Momento da jogada em passos: 1,5 é o meio do segundo passo. */
  tempo: SharedValue<number>;
  pixelsPorMetro: number;
  children: ReactNode;
};

/** O SVG da peça fica parado dentro de uma camada; só a camada anda, por transform. */
export function PecaAnimada({ amostras, tempo, pixelsPorMetro, children }: Props) {
  const { x, y } = amostras;
  const estilo = useAnimatedStyle(() => {
    const instante = Math.min(Math.max(tempo.value, 0) * AMOSTRAS_POR_PASSO, x.length - 1);
    const i = Math.floor(instante);
    const resto = instante - i;
    const ate = Math.min(i + 1, x.length - 1);
    const px = x[i]! + (x[ate]! - x[i]!) * resto;
    const py = y[i]! + (y[ate]! - y[i]!) * resto;
    return {
      transform: [
        { translateX: (px - ESQUERDA - CANTO) * pixelsPorMetro },
        { translateY: (py - TOPO - CANTO) * pixelsPorMetro },
      ],
    };
  });
  const lado = LADO * pixelsPorMetro;
  return (
    <Animated.View style={[estilos.camada, { width: lado, height: lado }, estilo]}>
      <Svg width={lado} height={lado} viewBox={`${-CANTO} ${-CANTO} ${LADO} ${LADO}`}>
        {children}
      </Svg>
    </Animated.View>
  );
}

const estilos = StyleSheet.create({ camada: { position: "absolute", left: 0, top: 0 } });
