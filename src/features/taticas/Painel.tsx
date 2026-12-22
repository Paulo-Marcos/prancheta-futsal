import { StyleSheet, View, type ViewProps } from "react-native";
import { cores } from "@/compartilhado/tema/tema";

/** Altura do que não pode sair da tela: o texto do passo e os botões principais. */
export const PAINEL_ESSENCIAL = 212;
/** No fim do treino os passos respondidos e "Treinar de novo" pedem mais espaço. */
export const PAINEL_DO_RESULTADO = 264;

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
