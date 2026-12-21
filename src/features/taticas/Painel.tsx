import { StyleSheet, View, type ViewProps } from "react-native";
import { cores } from "@/compartilhado/tema/tema";

/** Área branca abaixo da quadra, com o que fazer agora. */
export function Painel({ style, ...resto }: ViewProps) {
  return <View {...resto} style={[estilos.painel, style]} />;
}

const estilos = StyleSheet.create({
  painel: {
    flexGrow: 1,
    backgroundColor: cores.cartao,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
  },
});
