import type { ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cores, LARGURA_DA_COLUNA } from "../tema/tema";
import { BotaoDeFechar, Cobertura } from "./Cobertura";
import { Texto } from "./Texto";
import { LARGURA_DO_PAINEL, type usePainelLateral } from "./usePainelLateral";

/** Deixa o navegador rolar na vertical e entrega ao app o arrasto na horizontal. */
export const PUXAVEL = { touchAction: "pan-y", userSelect: "none" } as ViewStyle;

/**
 * O foco entra no painel enquanto ele ainda está fora da tela. Com `hidden`, o navegador rolaria a
 * coluna para mostrar quem o recebeu, e o painel apareceria de uma vez, sem acompanhar o dedo.
 */
const CORTE = Platform.select({ web: { overflow: "clip" }, default: { overflow: "hidden" } });

type Props = {
  titulo: string;
  painel: ReturnType<typeof usePainelLateral>;
  /** O que cabe fica parado; o que não cabe rola aqui dentro. */
  children: ReactNode;
};

/** Escolhas que entram pela direita, por cima da tela. */
export function PainelLateral({ titulo, painel, children }: Props) {
  const margens = useSafeAreaInsets();
  const { aberto, surdo, falta, fechar, arrastos } = painel;
  const sombra = useAnimatedStyle(() => ({ opacity: 1 - falta.get() / LARGURA_DO_PAINEL }));
  const toque = { pointerEvents: surdo ? "none" : "auto" } as const;
  const folha = useAnimatedStyle(() => ({ transform: [{ translateX: falta.get() }] }));

  if (!aberto) return null;
  return (
    <Cobertura titulo={titulo} aoFechar={fechar} sombra={sombra} testID="fora-do-painel">
      <View style={[estilos.coluna, CORTE as ViewStyle]}>
        <Animated.View
          {...arrastos.painel}
          testID="painel-lateral"
          style={[estilos.folha, PUXAVEL, { paddingTop: margens.top }, folha]}
        >
          <View aria-hidden style={estilos.alca} />
          <View style={[estilos.topo, toque]}>
            <Texto role="heading" aria-level={2} tamanho={20} peso={800}>
              {titulo}
            </Texto>
            <BotaoDeFechar aoFechar={fechar} />
          </View>
          {/* Com o mouse, o clique do fim do arrasto escolheria a opção de onde ele saiu. */}
          <ScrollView
            testID="opcoes-do-painel"
            style={[PUXAVEL, toque]}
            contentContainerStyle={[estilos.conteudo, { paddingBottom: 20 + margens.bottom }]}
            bounces={false}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Cobertura>
  );
}

const estilos = StyleSheet.create({
  coluna: {
    flex: 1,
    width: "100%",
    maxWidth: LARGURA_DA_COLUNA,
    alignSelf: "center",
    alignItems: "flex-end",
    pointerEvents: "box-none",
  },
  folha: {
    flex: 1,
    width: LARGURA_DO_PAINEL,
    backgroundColor: cores.cartao,
    borderTopLeftRadius: 24,
    borderBottomLeftRadius: 24,
  },
  alca: {
    position: "absolute",
    left: 7,
    top: "50%",
    width: 5,
    height: 48,
    marginTop: -24,
    borderRadius: 3,
    backgroundColor: cores.apagado,
  },
  topo: {
    height: 58,
    paddingTop: 14,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  conteudo: { flexGrow: 1, paddingTop: 16, paddingHorizontal: 20, gap: 16 },
});
