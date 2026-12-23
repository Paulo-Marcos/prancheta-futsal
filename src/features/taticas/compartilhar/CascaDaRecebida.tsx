import { router } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Topo } from "@/compartilhado/controles/Topo";
import { cores } from "@/compartilhado/tema/tema";
import type { Problema } from "@/dominio/link/link";
import { EXPLICACAO } from "./problemas";

/** O link não abriu: diz o que houve com ele e leva à lista. */
export function LinkQuebrado({ problema }: { problema: Problema }) {
  return (
    <Casca>
      <Aviso
        icone="elo"
        {...EXPLICACAO[problema]}
        acao={{ nome: "Ver as táticas", aoTocar: () => router.replace("/") }}
      />
    </Casca>
  );
}

export function AbrindoRecebida() {
  return (
    <Casca>
      <Carregando texto="Abrindo a tática…" />
    </Casca>
  );
}

/** O que se mostra enquanto a tática do link não pode aparecer. */
export function Casca({ children }: { children: ReactNode }) {
  return (
    <View style={estilos.tela}>
      <Coluna>
        <Topo titulo="Tática recebida" />
        <View style={estilos.conteudo}>{children}</View>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.cartao },
  conteudo: { padding: 20 },
});
