import { StyleSheet, View } from "react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";

export function SeloDeCancelado() {
  return (
    <View style={estilos.selo}>
      <Texto tamanho={13} peso={700} cor={cores.erro}>
        Cancelado
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  selo: {
    alignSelf: "center",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: cores.erroFundo,
  },
});
