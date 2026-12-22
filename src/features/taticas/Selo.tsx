import { StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import type { Resposta } from "@/dominio/jogada/treinarPosicao";
import { fraseDaResposta } from "./fraseDaResposta";

/** Certo ou longe, pela cor, pelo ícone e pela frase. */
export function Selo({ resposta }: { resposta: Resposta }) {
  const cor = resposta.acertou ? cores.ok : cores.erro;
  return (
    <View style={[estilos.selo, !resposta.acertou && estilos.deErro]}>
      <Icone nome={resposta.acertou ? "certo" : "errado"} tamanho={18} cor={cor} espessura={3} />
      <Texto tamanho={14} peso={700} cor={cor}>
        {fraseDaResposta(resposta)}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  selo: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: 10,
    backgroundColor: cores.okFundo,
  },
  deErro: { backgroundColor: cores.erroFundo },
});
