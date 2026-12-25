import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { G, Path } from "react-native-svg";
import { coresDaQuadra as cor } from "@/compartilhado/quadra/cores";
import { Folha } from "@/compartilhado/quadra/Folha";
import type { Ponto } from "@/dominio/quadra/medidas";

type Props = {
  de: Ponto;
  /** Só a direção conta: aonde ir é escolha da pessoa. */
  rumo: Ponto;
  pixelsPorMetro: number;
};

/** A partir da peça, em metros: a seta começa fora do anel dela. */
const SETA = { comeco: 1.9, fim: 4.1, ponta: 1.15, meiaLargura: 0.6 };
/** Quanto a mão anda na direção da seta antes de voltar. */
const IDA = 2;
const TEMPO = { ida: 1100, espera: 500 };

/** A mão que mostra o arrasto, com a seta para onde ele vai. */
export function DicaDaMao({ de, rumo, pixelsPorMetro }: Props) {
  const semMovimento = useReducedMotion();
  const andou = useSharedValue(0);
  const tamanho = Math.hypot(rumo[0] - de[0], rumo[1] - de[1]);
  const [dx, dy] = [(rumo[0] - de[0]) / tamanho, (rumo[1] - de[1]) / tamanho];
  const em = (aFrente: number, aoLado = 0) =>
    `${de[0] + dx * aFrente - dy * aoLado} ${de[1] + dy * aFrente + dx * aoLado}`;

  useEffect(() => {
    if (semMovimento) return;
    const ida = withTiming(1, { duration: TEMPO.ida, easing: Easing.inOut(Easing.quad) });
    andou.set(
      withRepeat(
        withSequence(
          withDelay(TEMPO.espera, ida),
          withDelay(TEMPO.espera, withTiming(0, { duration: 0 })),
        ),
        -1,
      ),
    );
    return () => cancelAnimation(andou);
  }, [andou, semMovimento]);

  const [longeX, longeY] = [dx * IDA * pixelsPorMetro, dy * IDA * pixelsPorMetro];
  const estilo = useAnimatedStyle(() => ({
    transform: [{ translateX: andou.value * longeX }, { translateY: andou.value * longeY }],
  }));

  return (
    <>
      <Folha>
        <Path
          d={`M${em(SETA.comeco)}L${em(SETA.fim)}`}
          stroke={cor.linha}
          strokeWidth={0.2}
          strokeLinecap="round"
          strokeDasharray="0.02 0.42"
        />
        <Path
          d={`M${em(SETA.fim + SETA.ponta)}L${em(SETA.fim, SETA.meiaLargura)}L${em(SETA.fim, -SETA.meiaLargura)}Z`}
          fill={cor.linha}
        />
      </Folha>
      <Animated.View testID="mao" style={[StyleSheet.absoluteFill, estilo]}>
        <Folha>
          <G transform={`translate(${de[0] + 0.2} ${de[1] + 0.2}) scale(0.115)`}>
            <Path
              d={MAO}
              fill={cor.linha}
              stroke={cor.contorno}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          </G>
        </Folha>
      </Animated.View>
    </>
  );
}

const MAO =
  "M8 13V4.5a1.5 1.5 0 0 1 3 0V11l5.6 1.2a3 3 0 0 1 2.4 3.2L18.5 20a3 3 0 0 1-3 2.5h-4a4 4 0 0 1-3.2-1.6L4 15.3a1.6 1.6 0 0 1 2.4-2.1z";
