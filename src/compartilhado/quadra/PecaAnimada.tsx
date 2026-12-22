import type { ReactNode } from "react";
import { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { AMOSTRAS_POR_PASSO, type Animacao } from "@/dominio/jogada/trajetoria";
import { CamadaDaPeca, deslocarAte } from "./CamadaDaPeca";

type Props = {
  amostras: Pick<Animacao, "x" | "y">;
  /** Momento da jogada em passos: 1,5 é o meio do segundo passo. */
  tempo: SharedValue<number>;
  pixelsPorMetro: number;
  children: ReactNode;
};

/** A peça que segue o tempo da jogada. */
export function PecaAnimada({ amostras, tempo, pixelsPorMetro, children }: Props) {
  const { x, y } = amostras;
  const estilo = useAnimatedStyle(() => {
    const instante = Math.min(Math.max(tempo.value, 0) * AMOSTRAS_POR_PASSO, x.length - 1);
    const i = Math.floor(instante);
    const resto = instante - i;
    const ate = Math.min(i + 1, x.length - 1);
    return deslocarAte(
      x[i]! + (x[ate]! - x[i]!) * resto,
      y[i]! + (y[ate]! - y[i]!) * resto,
      pixelsPorMetro,
    );
  });
  return (
    <CamadaDaPeca pixelsPorMetro={pixelsPorMetro} estilo={estilo}>
      {children}
    </CamadaDaPeca>
  );
}
