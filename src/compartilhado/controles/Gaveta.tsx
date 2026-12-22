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
import { alturas, cores, LARGURA_DA_COLUNA } from "../tema/tema";
import { Botao } from "./Botao";
import { Icone, type NomeDeIcone } from "./Icone";
import { Texto } from "./Texto";
import { useEcoDoToque } from "./useEcoDoToque";

type Props = {
  titulo: string;
  apoio?: string;
  /** Um X no alto, para a folha comprida que não termina em botões. */
  comFechar?: boolean;
  /** Voltar do Android, Esc ou toque fora. Nunca é a opção que perde trabalho. */
  aoFechar: () => void;
  children: ReactNode;
};

/** Folha que sobe do pé da tela para uma escolha curta. Prende o foco enquanto está aberta. */
export function Gaveta({ titulo, apoio, comFechar = false, aoFechar, children }: Props) {
  const margens = useSafeAreaInsets();
  // A folha cobre o que a abriu: o segundo toque de um toque duplo cai do lado de fora dela.
  const { ehEco } = useEcoDoToque(true);
  return (
    <Modal transparent statusBarTranslucent onRequestClose={aoFechar} aria-label={titulo}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[estilos.fundo, { paddingTop: margens.top + 16 }]}
      >
        <View
          testID="fora-da-gaveta"
          aria-hidden
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onResponderRelease={() => !ehEco() && aoFechar()}
        />
        <View style={estilos.folha}>
          <View style={estilos.topo}>
            <View style={estilos.textos}>
              <Texto role="heading" aria-level={2} tamanho={apoio ? 18 : 20} peso={800}>
                {titulo}
              </Texto>
              {apoio !== undefined && (
                <Texto cor={cores.suave} style={estilos.apoio}>
                  {apoio}
                </Texto>
              )}
            </View>
            {comFechar && (
              <Pressable
                role="button"
                aria-label="Fechar"
                onPress={aoFechar}
                style={estilos.fechar}
              >
                <Icone nome="fechar" cor={cores.tinta} />
              </Pressable>
            )}
          </View>
          <ScrollView
            style={estilos.rolagem}
            contentContainerStyle={[estilos.conteudo, { paddingBottom: 24 + margens.bottom }]}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {children}
          </ScrollView>
        </View>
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
  /** Fica no lugar, sem ação: tirá-la poria outra debaixo do dedo. */
  desativada?: boolean;
};

export function LinhaDaGaveta(props: LinhaProps) {
  const { icone, nome, apoio, aoTocar, perigo = false, desativada = false } = props;
  const cor = desativada ? cores.contorno : perigo ? cores.erro : cores.tinta;
  return (
    <Pressable
      role="button"
      disabled={desativada}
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
    flexShrink: 1,
    width: "100%",
    maxWidth: LARGURA_DA_COLUNA,
    alignSelf: "center",
    backgroundColor: cores.cartao,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  topo: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
  },
  fechar: {
    width: alturas.toque,
    height: alturas.toque,
    marginVertical: -8,
    marginRight: -10,
    alignItems: "center",
    justifyContent: "center",
  },
  rolagem: { flexGrow: 0 },
  conteudo: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  apoio: { marginTop: 2 },
  linha: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 14 },
  pressionada: { opacity: 0.6 },
  textos: { flex: 1 },
  par: { flexDirection: "row", gap: 10 },
  cancelar: { flex: 1 },
  confirmar: { flex: 1.4 },
});
