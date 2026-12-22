import type { ReactNode } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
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

/** Abaixo desta altura o painel aperta os espaços, para o que ele mostra caber sem rolar. */
const TELA_BAIXA = 640;

type Props = {
  titulo: string;
  /** Uma situação que vale para o painel todo, ao lado do título. */
  etiqueta?: string;
  /** O que o leitor de tela ouve ao entrar no painel. Sem ele, o título. */
  nome?: string;
  painel: ReturnType<typeof usePainelLateral>;
  /** Entre uma parte e outra. Em tela baixa é menor. */
  espaco?: number;
  /** O que cabe fica parado; o que não cabe rola aqui dentro. */
  children: ReactNode;
  /** Uma folha aberta daqui. Fica na mesma janela: o iPhone não abre duas soltas. */
  porCima?: ReactNode;
};

/** Escolhas que entram pela direita, por cima da tela. */
export function PainelLateral(props: Props) {
  const { titulo, etiqueta, nome = titulo, painel, espaco = 16, children, porCima } = props;
  const margens = useSafeAreaInsets();
  const baixa = useWindowDimensions().height - margens.top - margens.bottom < TELA_BAIXA;
  const entre = baixa ? 10 : espaco;
  const { aberto, surdo, falta, fechar, arrastos } = painel;
  const sombra = useAnimatedStyle(() => ({ opacity: 1 - falta.get() / LARGURA_DO_PAINEL }));
  const toque = { pointerEvents: surdo ? "none" : "auto" } as const;
  const folha = useAnimatedStyle(() => ({ transform: [{ translateX: falta.get() }] }));

  if (!aberto) return null;
  return (
    <Cobertura titulo={nome} aoFechar={fechar} sombra={sombra} testID="fora-do-painel">
      <View style={[estilos.coluna, CORTE as ViewStyle]}>
        <Animated.View
          {...arrastos.painel}
          testID="painel-lateral"
          style={[estilos.folha, PUXAVEL, { paddingTop: margens.top }, folha]}
        >
          <View aria-hidden style={estilos.alca} />
          <View style={[estilos.topo, baixa && estilos.topoJusto, toque]}>
            <View style={estilos.titulo}>
              <Texto role="heading" aria-level={2} tamanho={20} peso={800}>
                {titulo}
              </Texto>
              {etiqueta !== undefined && (
                <View style={estilos.etiqueta}>
                  <Texto tamanho={14} peso={700} cor={cores.suave}>
                    {etiqueta}
                  </Texto>
                </View>
              )}
            </View>
            <BotaoDeFechar aoFechar={fechar} />
          </View>
          {/* Com o mouse, o clique do fim do arrasto escolheria a opção de onde ele saiu. */}
          <ScrollView
            testID="opcoes-do-painel"
            style={[PUXAVEL, toque]}
            contentContainerStyle={[
              estilos.conteudo,
              { paddingTop: entre, gap: entre, paddingBottom: (baixa ? 14 : 20) + margens.bottom },
            ]}
            bounces={false}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
      {porCima}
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
  titulo: { flexDirection: "row", alignItems: "center", gap: 10 },
  etiqueta: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: cores.fundo,
  },
  topoJusto: { height: 52, paddingTop: 8 },
  conteudo: { flexGrow: 1, paddingHorizontal: 20 },
});
