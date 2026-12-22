import { useRef } from "react";
import { StyleSheet, View, type GestureResponderEvent, type ViewStyle } from "react-native";
import { pontoDoToque } from "@/compartilhado/quadra/enquadramento";
import { useRecorte } from "@/compartilhado/quadra/recorte";
import { dentroDaQuadra, type Ponto } from "@/dominio/quadra/medidas";
import type { Alvo, Arrasto } from "./PecaSolta";

type Props = {
  arrasto: Arrasto;
  vez: number;
  larguraEmPixels: number;
  pixelsPorMetro: number;
  /** O que está debaixo do dedo, e onde. */
  acharAlvo: (ponto: Ponto) => { alvo: Alvo; ponto: Ponto } | null;
  aoSoltar: (alvo: Alvo, ponto: Ponto) => void;
  /** Encostou e soltou sem arrastar. Nulo é a quadra vazia. */
  aoTocar: (alvo: Alvo | null) => void;
};

type Pegada = {
  dedo: string | number;
  de: { x: number; y: number };
  alvo: Alvo;
  origem: Ponto;
  arrastou: boolean;
};

/** Menos do que isto entre encostar e soltar é toque, não arrasto. */
const FOLGA_DO_DEDO = 6;
/** Sem isto o navegador rola a página em vez de levar a peça. */
const SEM_ROLAGEM = { touchAction: "none", userSelect: "none" } as ViewStyle;

/** Leva a peça com o dedo. Nada aqui passa pelo estado do React até ela ser solta. */
export function AreaDeArrasto(props: Props) {
  const { arrasto, vez, larguraEmPixels, pixelsPorMetro, acharAlvo, aoSoltar, aoTocar } = props;
  const { parte, enquadramento } = useRecorte();
  const pegada = useRef<Pegada | null>(null);

  function pegar({ nativeEvent }: GestureResponderEvent) {
    const { locationX: x, locationY: y, pageX, pageY, identifier } = nativeEvent;
    const achado = acharAlvo(pontoDoToque({ x, y }, larguraEmPixels, enquadramento));
    pegada.current = achado && {
      dedo: identifier,
      de: { x: pageX, y: pageY },
      alvo: achado.alvo,
      origem: achado.ponto,
      arrastou: false,
    };
  }

  function levar({ nativeEvent }: GestureResponderEvent) {
    const atual = pegada.current;
    if (!atual) return;
    // Um segundo dedo na tela não pode puxar a peça para ele.
    const dedo = nativeEvent.touches?.find(({ identifier }) => identifier === atual.dedo);
    const { pageX, pageY } = dedo ?? nativeEvent;
    if (!dedo && nativeEvent.identifier !== atual.dedo) return;
    const [dx, dy] = [pageX - atual.de.x, pageY - atual.de.y];
    if (!atual.arrastou && Math.hypot(dx, dy) < FOLGA_DO_DEDO) return;
    atual.arrastou = true;
    const [deX, deY] = atual.origem;
    const [x, y] = dentroDaQuadra([deX + dx / pixelsPorMetro, deY + dy / pixelsPorMetro], parte);
    arrasto.set({ alvo: atual.alvo, x, y, vez });
  }

  function soltar() {
    const atual = pegada.current;
    pegada.current = null;
    const fim = arrasto.get();
    if (atual?.arrastou && fim) aoSoltar(atual.alvo, [fim.x, fim.y]);
    else aoTocar(atual?.alvo ?? null);
  }

  /** O sistema tomou o toque (ligação, gesto de voltar): a peça volta para onde estava. */
  function largar() {
    pegada.current = null;
    arrasto.set(null);
  }

  return (
    <View
      testID="area-de-arrasto"
      style={[StyleSheet.absoluteFill, SEM_ROLAGEM]}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={pegar}
      onResponderMove={levar}
      onResponderRelease={soltar}
      onResponderTerminate={largar}
    />
  );
}
