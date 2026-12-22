import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo, type Volta } from "@/compartilhado/controles/Topo";
import { alturas, cores } from "@/compartilhado/tema/tema";

type Props = {
  titulo: string;
  volta: Volta;
  /** Botão no canto direito do topo. */
  acao?: ReactNode;
  children: ReactNode;
  /** Preso embaixo, sempre à vista. */
  rodape?: ReactNode;
  /** Separa o rodapé da lista que passa por baixo dele. */
  comBarra?: boolean;
};

/** Moldura das telas de dentro do calendário. A página não rola: só a lista que ela tiver. */
export function Quadro({ titulo, volta, acao, children, rodape, comBarra = false }: Props) {
  const margens = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={estilos.tela}
    >
      <Coluna style={{ paddingBottom: margens.bottom }}>
        <Topo titulo={titulo} volta={volta} acao={acao} />
        <View style={estilos.meio}>{children}</View>
        {rodape && <View style={[estilos.rodape, comBarra && estilos.barra]}>{rodape}</View>}
      </Coluna>
    </KeyboardAvoidingView>
  );
}

export function BotaoDoTopo({ children, aoTocar }: { children: string; aoTocar: () => void }) {
  return (
    <Pressable role="button" onPress={aoTocar} style={estilos.botao}>
      <Texto peso={700} cor={cores.cartao}>
        {children}
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  meio: { flex: 1 },
  rodape: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14, gap: 8 },
  barra: { backgroundColor: cores.cartao, borderTopWidth: 1, borderTopColor: cores.linha },
  botao: {
    minHeight: alturas.toque,
    marginRight: 4,
    paddingHorizontal: 14,
    borderRadius: 12,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
  },
});
