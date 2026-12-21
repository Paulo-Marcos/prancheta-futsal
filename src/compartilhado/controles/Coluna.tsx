import { StyleSheet, View, type ViewProps } from "react-native";
import { LARGURA_DA_COLUNA } from "../tema/tema";

/** Largura de celular, centrada quando a tela é maior. */
export function Coluna({ style, ...resto }: ViewProps) {
  return <View {...resto} style={[estilos.coluna, style]} />;
}

const estilos = StyleSheet.create({
  coluna: { flex: 1, width: "100%", maxWidth: LARGURA_DA_COLUNA, alignSelf: "center" },
});
