import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { coresDaQuadra } from "./cores";
import { METADE_DE_ATAQUE, PROPORCAO } from "./enquadramento";

type Props = {
  /** Em tela baixa a quadra encolhe até aqui, e o entorno preenche os lados. */
  alturaMaxima?: number;
  /** Recebe a largura medida, em pixels. Zero antes da primeira medida. */
  children: (medida: { largura: number; pixelsPorMetro: number }) => ReactNode;
};

/** O espaço da quadra na tela, na proporção certa, e a conta de metros para pixels. */
export function MolduraDaQuadra({ alturaMaxima, children }: Props) {
  const [largura, setLargura] = useState(0);
  return (
    <View style={estilos.entorno}>
      <View
        style={[
          estilos.quadra,
          alturaMaxima !== undefined && { maxWidth: alturaMaxima * PROPORCAO },
        ]}
        onLayout={({ nativeEvent }) => setLargura(nativeEvent.layout.width)}
        testID="quadra"
      >
        {children({ largura, pixelsPorMetro: largura / METADE_DE_ATAQUE.largura })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  entorno: { alignItems: "center", backgroundColor: coresDaQuadra.entorno },
  quadra: { width: "100%", aspectRatio: PROPORCAO, overflow: "hidden" },
});
