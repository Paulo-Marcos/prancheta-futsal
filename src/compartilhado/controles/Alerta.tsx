import { StyleSheet, View } from "react-native";
import { cores, raios } from "../tema/tema";
import { Icone } from "./Icone";
import { Texto } from "./Texto";

/** Algo deu errado, mas o resto da tela funciona. Quando a tela toda parou, é `Aviso`. */
export function Alerta({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <View role="status" style={estilos.faixa}>
      <Icone nome="alerta" cor={cores.erro} />
      <View style={estilos.textos}>
        <Texto tamanho={16} peso={700}>
          {titulo}
        </Texto>
        <Texto tamanho={14} style={estilos.texto}>
          {texto}
        </Texto>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  faixa: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: raios.cartao,
    backgroundColor: cores.erroFundo,
  },
  textos: { flex: 1 },
  texto: { marginTop: 2 },
});
