import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cores, LARGURA_DA_COLUNA } from "../tema/tema";
import { Botao } from "./Botao";
import { Icone, type NomeDeIcone } from "./Icone";
import { Texto } from "./Texto";

type Props = {
  titulo: string;
  apoio?: string;
  /** Voltar do Android, Esc ou toque fora. Nunca é a opção que perde trabalho. */
  aoFechar: () => void;
  children: ReactNode;
};

/** Folha que sobe do pé da tela para uma escolha curta. Prende o foco enquanto está aberta. */
export function Gaveta({ titulo, apoio, aoFechar, children }: Props) {
  const margens = useSafeAreaInsets();
  return (
    <Modal transparent statusBarTranslucent onRequestClose={aoFechar} aria-label={titulo}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={estilos.fundo}
      >
        <View
          testID="fora-da-gaveta"
          aria-hidden
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onResponderRelease={aoFechar}
        />
        <ScrollView
          style={estilos.folha}
          contentContainerStyle={[estilos.conteudo, { paddingBottom: 24 + margens.bottom }]}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View>
            <Texto role="heading" aria-level={2} tamanho={apoio ? 18 : 20} peso={800}>
              {titulo}
            </Texto>
            {apoio !== undefined && (
              <Texto cor={cores.suave} style={estilos.apoio}>
                {apoio}
              </Texto>
            )}
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type LinhaProps = {
  icone: NomeDeIcone;
  nome: string;
  apoio?: string;
  aoTocar: () => void;
  perigo?: boolean;
};

export function LinhaDaGaveta({ icone, nome, apoio, aoTocar, perigo = false }: LinhaProps) {
  const cor = perigo ? cores.erro : cores.tinta;
  return (
    <Pressable
      role="button"
      onPress={aoTocar}
      style={({ pressed }) => [estilos.linha, pressed && estilos.pressionada]}
    >
      <Icone nome={icone} cor={cor} />
      <View style={estilos.textos}>
        <Texto tamanho={16} peso={700} cor={cor}>
          {nome}
        </Texto>
        {apoio !== undefined && (
          <Texto tamanho={14} cor={cores.suave}>
            {apoio}
          </Texto>
        )}
      </View>
    </Pressable>
  );
}

type Acao = { nome: string; aoTocar: () => void };

/** Desistir à esquerda, confirmar à direita e um pouco maior. */
export function ParDeBotoes({ cancelar, confirmar }: { cancelar: Acao; confirmar: Acao }) {
  return (
    <View style={estilos.par}>
      <Botao tipo="secundario" aoTocar={cancelar.aoTocar} style={estilos.cancelar}>
        {cancelar.nome}
      </Botao>
      <Botao aoTocar={confirmar.aoTocar} style={estilos.confirmar}>
        {confirmar.nome}
      </Botao>
    </View>
  );
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(6,19,48,0.6)" },
  folha: {
    flexGrow: 0,
    width: "100%",
    maxWidth: LARGURA_DA_COLUNA,
    alignSelf: "center",
    backgroundColor: cores.cartao,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  conteudo: { paddingHorizontal: 20, paddingTop: 24, gap: 16 },
  apoio: { marginTop: 2 },
  linha: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 14 },
  pressionada: { opacity: 0.6 },
  textos: { flex: 1 },
  par: { flexDirection: "row", gap: 10 },
  cancelar: { flex: 1 },
  confirmar: { flex: 1.4 },
});
