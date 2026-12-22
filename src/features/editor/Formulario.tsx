import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Botao } from "@/compartilhado/controles/Botao";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo, type Volta } from "@/compartilhado/controles/Topo";
import { cores } from "@/compartilhado/tema/tema";

type Props = {
  titulo: string;
  volta?: Volta;
  /** Fica sempre à vista, no pé da tela. */
  acao?: { nome: string; aoTocar: () => void };
  children: ReactNode;
};

/** Tela de preencher: topo, campos que rolam e a ação presa embaixo. */
export function Formulario({ titulo, volta, acao, children }: Props) {
  const margens = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={estilos.tela}
    >
      <Coluna style={{ paddingBottom: margens.bottom }}>
        <Topo titulo={titulo} volta={volta} />
        <ScrollView
          contentContainerStyle={estilos.campos}
          keyboardShouldPersistTaps="handled"
          style={estilos.rolagem}
        >
          {children}
        </ScrollView>
        {acao && (
          <View style={estilos.rodape}>
            <Botao aoTocar={acao.aoTocar}>{acao.nome}</Botao>
          </View>
        )}
      </Coluna>
    </KeyboardAvoidingView>
  );
}

type PropsDoGrupo = {
  nome: string;
  /** Fica com a altura que os outros campos deixam. */
  cresce?: boolean;
  children: ReactNode;
};

export function Grupo({ nome, cresce = false, children }: PropsDoGrupo) {
  return (
    <View style={[estilos.grupo, cresce && estilos.cresce]}>
      <Texto tamanho={14} peso={700}>
        {nome}
      </Texto>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  rolagem: { flex: 1 },
  // Embaixo, quem separa é o rodapé: em 360x560 os campos cabem também com o aviso do nome.
  campos: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4, gap: 12 },
  rodape: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 },
  grupo: { gap: 6 },
  cresce: { flexGrow: 1 },
});
