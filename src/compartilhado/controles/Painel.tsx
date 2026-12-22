import { StyleSheet, View, type ViewProps } from "react-native";
import { cores } from "@/compartilhado/tema/tema";

/** Área branca abaixo da quadra, com o que fazer agora. Tem a altura do que mostra. */
export function Painel({ style, ...resto }: ViewProps) {
  return <View {...resto} style={[estilos.painel, style]} />;
}

const estilos = StyleSheet.create({
  painel: { backgroundColor: cores.cartao, paddingHorizontal: 20, paddingVertical: 12, gap: 10 },
});
