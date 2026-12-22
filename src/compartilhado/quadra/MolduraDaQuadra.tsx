import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { coresDaQuadra } from "./cores";
import { METADE_DE_ATAQUE, PROPORCAO } from "./enquadramento";

/** Mais baixa do que isto, a quadra não serve: aí, e só aí, quem rola é a tela. */
const PISO_DA_QUADRA = 180;

type Props = {
  /** Recebe a largura medida, em pixels. Zero antes da primeira medida. */
  children: (medida: { largura: number; pixelsPorMetro: number }) => ReactNode;
};

/**
 * Ocupa a altura que o painel deixa e põe nela a maior quadra que couber, na proporção certa. O
 * entorno preenche o que sobra.
 */
export function MolduraDaQuadra({ children }: Props) {
  const [altura, setAltura] = useState<number | null>(null);
  const [largura, setLargura] = useState(0);
  return (
    <View
      testID="entorno"
      style={estilos.entorno}
      onLayout={({ nativeEvent }) => setAltura(nativeEvent.layout.height)}
    >
      <View
        style={[estilos.quadra, altura !== null && { maxWidth: altura * PROPORCAO }]}
        onLayout={({ nativeEvent }) => setLargura(nativeEvent.layout.width)}
        testID="quadra"
      >
        {children({ largura, pixelsPorMetro: largura / METADE_DE_ATAQUE.largura })}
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
  quadra: { width: "100%", aspectRatio: PROPORCAO, overflow: "hidden" },
});
