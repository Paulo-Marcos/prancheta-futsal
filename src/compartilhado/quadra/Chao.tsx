import { memo } from "react";
import { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { QUADRA } from "@/dominio/quadra/medidas";
import { coresDaQuadra as cor } from "./cores";
import { centimetros } from "./enquadramento";
import { useIdDeSvg } from "./useIdDeSvg";

const FIM_DO_PISO = 21.6;
const FAIXAS = Array.from({ length: 10 }, (_, i) => i * 2);
const LINHAS =
  "M0 21.6V0H20V21.6M0 20H20M2.5 0A6 6 0 0 0 8.5 6H11.5A6 6 0 0 0 17.5 0M7 20A3 3 0 0 1 13 20M0 0.35A0.35 0.35 0 0 0 0.35 0M20 0.35A0.35 0.35 0 0 1 19.65 0";
const REDE = malhaDaRede();

/** Piso, linhas e gol. Não muda durante a jogada, então desenha uma vez só. */
export const Chao = memo(function Chao() {
  const piso = useIdDeSvg();
  return (
    <>
      <Defs>
        <LinearGradient id={piso} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={cor.piso} />
          <Stop offset="1" stopColor={cor.pisoFundo} />
        </LinearGradient>
      </Defs>
      <Rect x={-1.2} y={-2} width={22.4} height={23.6} fill={cor.entorno} />
      <Rect width={QUADRA.largura} height={FIM_DO_PISO} fill={`url(#${piso})`} />
      {FAIXAS.map((x) => (
        <Rect key={x} x={x} width={1} height={FIM_DO_PISO} fill={cor.linha} opacity={0.028} />
      ))}
      <Path d="M2.5 0A6 6 0 0 0 8.5 6H11.5A6 6 0 0 0 17.5 0Z" fill={cor.area} />
      <Path d="M7 20A3 3 0 0 1 13 20Z" fill={cor.area} opacity={0.7} />
      <Path d={LINHAS} fill="none" stroke={cor.linha} strokeOpacity={0.82} strokeWidth={0.1} />
      <G fill={cor.linha} opacity={0.9}>
        <Circle cx={10} cy={QUADRA.penalti} r={0.15} />
        <Circle cx={10} cy={QUADRA.tiroLivreSemBarreira} r={0.15} />
      </G>
      <Rect x={8.5} y={-1.1} width={3} height={1.1} fill={cor.linha} opacity={0.08} />
      <Path d={REDE} fill="none" stroke={cor.linha} strokeOpacity={0.38} strokeWidth={0.045} />
      <Path
        d="M8.5 0.02V-1.1H11.5V0.02"
        fill="none"
        stroke={cor.linha}
        strokeWidth={0.2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </>
  );
});

function malhaDaRede(): string {
  const { esquerda, direita } = QUADRA.gol;
  const fios = (de: number, passo: number, quantos: number) =>
    Array.from({ length: quantos }, (_, i) => centimetros(de + i * passo));
  const verticais = fios(esquerda + 0.3, 0.3, 9).map((x) => `M${x} 0V-1.05`);
  const horizontais = fios(-0.25, -0.27, 4).map((y) => `M${esquerda} ${y}H${direita}`);
  return [...verticais, ...horizontais].join("");
}
