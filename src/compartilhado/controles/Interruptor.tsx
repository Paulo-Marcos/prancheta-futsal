import { Pressable, StyleSheet, View } from "react-native";
import { cores } from "../tema/tema";
import { alternarComEspaco } from "./alternarComEspaco";
import { Texto } from "./Texto";

type Props = { nome: string; ligado: boolean; aoTocar: () => void; tamanho?: number };

/** A linha inteira liga e desliga, não só a chave. */
export function Interruptor({ nome, ligado, aoTocar, tamanho = 16 }: Props) {
  return (
    <Pressable
      role="switch"
      aria-checked={ligado}
      aria-label={nome}
      onPress={aoTocar}
      onKeyDown={alternarComEspaco(aoTocar)}
      style={estilos.linha}
    >
      <Texto tamanho={tamanho} peso={600}>
        {nome}
      </Texto>
      <View style={[estilos.trilho, ligado && estilos.ligado]}>
        <View style={estilos.botao} />
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  linha: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  trilho: {
    width: 50,
    height: 30,
    borderRadius: 15,
    padding: 3,
    alignItems: "flex-start",
    backgroundColor: cores.contorno,
  },
  ligado: { alignItems: "flex-end", backgroundColor: cores.azul },
  botao: { width: 24, height: 24, borderRadius: 12, backgroundColor: cores.cartao },
});
