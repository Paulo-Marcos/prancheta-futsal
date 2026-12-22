import { useState, type ReactNode } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { coresDaQuadra } from "./cores";
import { METADE_DE_ATAQUE, PROPORCAO } from "./enquadramento";

/** Mais baixa do que isto, a quadra não serve: aí, e só aí, quem rola é a tela. */
const PISO_DA_QUADRA = 180;

export type MedidaDaQuadra = ReturnType<typeof useMedidaDaQuadra>;

/**
 * A largura da maior quadra que cabe no entorno, em pixels, ou zero antes de medir, e a altura que
 * ela deixa livre ali. Fica com a tela, e não com a quadra: quem troca uma quadra por outra não a vê
 * nascer de novo em outro tamanho.
 */
export function useMedidaDaQuadra() {
  const [entorno, setEntorno] = useState({ width: 0, height: 0 });
  const largura = Math.min(entorno.width, entorno.height * PROPORCAO);
  return {
    largura,
    sobra: entorno.height - largura / PROPORCAO,
    medir: ({ nativeEvent }: LayoutChangeEvent) => setEntorno(nativeEvent.layout),
  };
}

export type PropsDaMoldura = {
  medida: MedidaDaQuadra;
  /** Quanto da sobra o painel ocupa, em pixels. A quadra fica no meio do resto. */
  coberto?: number;
  children: (pixelsPorMetro: number) => ReactNode;
};

/**
 * Ocupa a altura que o painel deixa, com a quadra no meio. O chão e as peças saem da mesma medida:
 * nenhum quadro mostra um num tamanho e as outras em outro.
 */
export function MolduraDaQuadra({ medida, coberto = 0, children }: PropsDaMoldura) {
  const { largura, medir } = medida;
  return (
    <View testID="entorno" style={[estilos.entorno, { paddingBottom: coberto }]} onLayout={medir}>
      <View testID="quadra" style={[estilos.quadra, { width: largura }]}>
        {children(largura / METADE_DE_ATAQUE.largura)}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  entorno: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: PISO_DA_QUADRA,
    minHeight: PISO_DA_QUADRA,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: coresDaQuadra.entorno,
  },
  quadra: { aspectRatio: PROPORCAO, overflow: "hidden" },
});
