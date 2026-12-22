import type { ComponentProps, ReactNode } from "react";
import { StyleSheet } from "react-native";
import Animated from "react-native-reanimated";
import Svg from "react-native-svg";
import { METADE_DE_ATAQUE } from "./enquadramento";

/** Lado do quadro da peça, em metros: cabe o anel de quem é você ou de quem foi escolhido. */
const LADO = 3.2;
const CANTO = LADO / 2;
const { x: ESQUERDA, y: TOPO } = METADE_DE_ATAQUE;

/** Leva o quadro da peça até um ponto da quadra, dado em metros. */
export function deslocarAte(x: number, y: number, pixelsPorMetro: number) {
  "worklet";
  return {
    transform: [
      { translateX: (x - ESQUERDA - CANTO) * pixelsPorMetro },
      { translateY: (y - TOPO - CANTO) * pixelsPorMetro },
    ],
  };
}

type Props = {
  pixelsPorMetro: number;
  estilo: ComponentProps<typeof Animated.View>["style"];
  testID?: string;
  children: ReactNode;
};

/** O SVG da peça fica parado dentro de uma camada; só a camada anda, por transform. */
export function CamadaDaPeca({ pixelsPorMetro, estilo, testID, children }: Props) {
  const lado = LADO * pixelsPorMetro;
  return (
    <Animated.View testID={testID} style={[estilos.camada, { width: lado, height: lado }, estilo]}>
      <Svg width={lado} height={lado} viewBox={`${-CANTO} ${-CANTO} ${LADO} ${LADO}`}>
        {children}
      </Svg>
    </Animated.View>
  );
}

const estilos = StyleSheet.create({ camada: { position: "absolute", left: 0, top: 0 } });
