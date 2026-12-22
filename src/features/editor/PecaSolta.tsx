import type { ReactNode } from "react";
import { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { CamadaDaPeca, deslocarAte } from "@/compartilhado/quadra/CamadaDaPeca";
import type { Peca } from "@/dominio/jogada/jogada";
import type { Ponto } from "@/dominio/quadra/medidas";

export type Alvo = Peca | "alca";
/** O que está sendo arrastado e onde ele está agora, em metros. */
export type EmArrasto = { alvo: Alvo; x: number; y: number };
export type Arrasto = SharedValue<EmArrasto | null>;

type Props = {
  id: Alvo | "bola";
  ponto: Ponto;
  arrasto: Arrasto;
  pixelsPorMetro: number;
  /** A bola no pé de alguém vai junto quando essa peça é arrastada. */
  presaA?: { peca: Peca; ponto: Ponto };
  children: ReactNode;
};

/** A peça fica no lugar do desenho até o dedo a levar. No arrasto só o transform dela muda. */
export function PecaSolta({ id, ponto, arrasto, pixelsPorMetro, presaA, children }: Props) {
  const estilo = useAnimatedStyle(() => {
    const agora = arrasto.value;
    if (agora && agora.alvo === id) return deslocarAte(agora.x, agora.y, pixelsPorMetro);
    if (agora && presaA && agora.alvo === presaA.peca) {
      const [x, y] = presaA.ponto;
      return deslocarAte(ponto[0] + agora.x - x, ponto[1] + agora.y - y, pixelsPorMetro);
    }
    return deslocarAte(ponto[0], ponto[1], pixelsPorMetro);
  });
  return (
    <CamadaDaPeca testID={`peca-${id}`} pixelsPorMetro={pixelsPorMetro} estilo={estilo}>
      {children}
    </CamadaDaPeca>
  );
}
