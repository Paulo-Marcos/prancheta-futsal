import { StyleSheet, View } from "react-native";
import { cores } from "../tema/tema";
import { Icone } from "./Icone";

/** O quadradinho de uma linha que se marca. Quem diz se está marcada é a linha. */
export function Caixa({ marcada }: { marcada: boolean }) {
  return (
    <View style={[estilos.caixa, marcada && estilos.marcada]}>
      {marcada && <Icone nome="certo" cor={cores.cartao} tamanho={18} espessura={3.2} />}
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: cores.contorno,
    alignItems: "center",
    justifyContent: "center",
  },
  marcada: { backgroundColor: cores.azul, borderColor: cores.azul },
});
