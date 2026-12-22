import type { ReactNode } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import Animated, { type AnimatedStyle } from "react-native-reanimated";
import { alturas, cores } from "../tema/tema";
import { Icone } from "./Icone";
import { useEcoDoToque } from "./useEcoDoToque";

type Props = Pick<ViewProps, "testID"> & {
  titulo: string;
  /** Voltar do Android, Esc ou toque fora. Nunca é a opção que perde trabalho. */
  aoFechar: () => void;
  /** Para a sombra clarear junto com o que entra e sai. */
  sombra?: StyleProp<AnimatedStyle<ViewStyle>>;
  children: ReactNode;
};

/** Escurece a tela e prende o foco no que está por cima. Ao fechar, o foco volta a quem abriu. */
export function Cobertura({ titulo, aoFechar, sombra, children, testID }: Props) {
  // O que abre cobre o botão que o abriu: o segundo toque de um toque duplo cai do lado de fora.
  const { ehEco } = useEcoDoToque(true);
  return (
    <Modal
      testID="janela"
      transparent
      statusBarTranslucent
      onRequestClose={aoFechar}
      aria-label={titulo}
    >
      <Animated.View
        testID={testID}
        aria-hidden
        style={[StyleSheet.absoluteFill, estilos.sombra, sombra]}
        onStartShouldSetResponder={() => true}
        onResponderRelease={() => !ehEco() && aoFechar()}
      />
      {children}
    </Modal>
  );
}

export function BotaoDeFechar({ aoFechar }: Pick<Props, "aoFechar">) {
  return (
    <Pressable role="button" aria-label="Fechar" onPress={aoFechar} style={estilos.fechar}>
      <Icone nome="fechar" cor={cores.tinta} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  sombra: { backgroundColor: "rgba(6,19,48,0.6)" },
  fechar: {
    width: alturas.toque,
    height: alturas.toque,
    marginVertical: -8,
    marginRight: -10,
    alignItems: "center",
    justifyContent: "center",
  },
});
