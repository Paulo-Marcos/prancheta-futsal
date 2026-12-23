import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";

type Props = {
  /** No canto do título: a equipe aberta ou a conta. */
  acao?: ReactNode;
  children: ReactNode;
};

/** A aba Equipe: o título e o que ela mostra agora. */
export function Pagina({ acao, children }: Props) {
  const margens = useSafeAreaInsets();
  return (
    <View style={estilos.tela}>
      <StatusBar style="dark" />
      <Coluna style={{ paddingTop: margens.top }}>
        <View style={estilos.topo}>
          <Texto role="heading" aria-level={1} tamanho={26} peso={800} style={estilos.titulo}>
            Equipe
          </Texto>
          {acao}
        </View>
        {children}
      </Coluna>
    </View>
  );
}

/** O que cabe fica parado, com a ação no pé. Só rola com o teclado aberto ou a letra muito grande. */
export function Corpo({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      contentContainerStyle={estilos.corpo}
      keyboardShouldPersistTaps="handled"
      bounces={false}
    >
      {children}
    </ScrollView>
  );
}

/** A frase grande que abre a tela, e o que ela quer dizer. */
export function Abertura({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <View>
      <Texto role="heading" aria-level={2} tamanho={22} peso={800} style={estilos.abertura}>
        {titulo}
      </Texto>
      <Texto tamanho={16} cor={cores.suave} style={estilos.apoio}>
        {texto}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  topo: {
    minHeight: 60,
    paddingHorizontal: 20,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  titulo: { flex: 1, letterSpacing: -0.5 },
  corpo: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 16, gap: 16 },
  abertura: { letterSpacing: -0.3 },
  apoio: { marginTop: 6 },
});
