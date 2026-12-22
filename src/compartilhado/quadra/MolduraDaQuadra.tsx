import { useState, type ReactNode } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { coresDaQuadra } from "./cores";
import type { Parte } from "@/dominio/quadra/medidas";
import { ENQUADRAMENTOS, proporcaoDe } from "./enquadramento";
import { ParteDaMoldura } from "./recorte";

/** Mais baixa do que isto, a quadra não serve: aí, e só aí, quem rola é a tela. */
const PISO_DA_QUADRA = 180;

export type MedidaDaQuadra = ReturnType<typeof useMedidaDaQuadra>;

/**
 * A largura da maior quadra que cabe no entorno, em pixels, ou zero antes de medir, e a altura que
 * ela deixa livre ali. Fica com a tela, e não com a quadra: quem troca uma quadra por outra não a vê
 * nascer de novo em outro tamanho.
 */
export function useMedidaDaQuadra(parte: Parte = "ataque") {
  const [entorno, setEntorno] = useState({ width: 0, height: 0 });
  const largura = Math.min(entorno.width, entorno.height * proporcaoDe(parte));
  return {
    parte,
    largura,
    sobra: entorno.height - largura / proporcaoDe(parte),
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
  const { parte, largura, medir } = medida;
  return (
    <View testID="entorno" style={[estilos.entorno, { paddingBottom: coberto }]} onLayout={medir}>
      <View
        testID="quadra"
        style={[
          parte !== "inteira" && estilos.recortada,
          { width: largura, aspectRatio: proporcaoDe(parte) },
        ]}
      >
        <ParteDaMoldura value={parte}>
          {children(largura / ENQUADRAMENTOS[parte].largura)}
        </ParteDaMoldura>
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
  // Na inteira há marinho dos dois lados, e o anel da peça na lateral aparece todo sobre ele.
  recortada: { overflow: "hidden" },
});
