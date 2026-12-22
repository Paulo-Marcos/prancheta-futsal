import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { cores } from "@/compartilhado/tema/tema";
import { Topo } from "@/compartilhado/controles/Topo";

export function TelaNaoEncontrada() {
  return (
    <View style={estilos.tela}>
      <Coluna>
        <Topo titulo="Tática" />
        <View style={estilos.conteudo}>
          <Aviso
            icone="quadra"
            titulo="Esta tática não está aqui"
            texto="Ela pode ter sido arquivada, ou o link veio incompleto."
            acao={{ nome: "Ver as táticas", aoTocar: () => router.replace("/") }}
          />
        </View>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 20 },
});
