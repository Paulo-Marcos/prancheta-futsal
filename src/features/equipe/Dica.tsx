import { StyleSheet, View } from "react-native";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";

/** Um lembrete do que fazer, no meio da tela. */
export function Dica({ icone, children }: { icone: NomeDeIcone; children: string }) {
  return (
    <View style={estilos.dica}>
      <Icone nome={icone} cor={cores.azul} tamanho={22} />
      <Texto peso={500} style={estilos.texto}>
        {children}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  dica: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: cores.azulClaro,
  },
  texto: { flex: 1, lineHeight: 20.3 },
});
