import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { cores } from "@/compartilhado/tema/tema";

export function TelaNaoEncontrada() {
  return (
    <View style={estilos.tela}>
      <Coluna style={estilos.coluna}>
        <Aviso
          icone="busca"
          titulo="Esta página não existe"
          texto="O link pode estar incompleto. As táticas da equipe continuam no lugar."
          acao={{ nome: "Ver táticas", aoTocar: () => router.replace("/") }}
        />
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  coluna: { padding: 20, justifyContent: "center" },
});
