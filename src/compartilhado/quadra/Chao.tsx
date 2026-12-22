import { memo } from "react";
import { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { QUADRA, type Parte } from "@/dominio/quadra/medidas";
import { coresDaQuadra as cor } from "./cores";
import { centimetros, ENQUADRAMENTOS } from "./enquadramento";
import { useIdDeSvg } from "./useIdDeSvg";

const MEIO = QUADRA.meioCampo;
/** Sozinha, a metade segue um pouco além da linha do meio, para não parecer que a quadra acaba ali. */
const FIM_DO_PISO = 21.6;
const FAIXAS = Array.from({ length: 10 }, (_, i) => i * 2);
const LADOS = `M0 ${FIM_DO_PISO}V0H20V${FIM_DO_PISO}M0 20H20`;
const LADOS_ATE_O_MEIO = "M0 20V0H20V20M0 20H20";
const AREA = "M2.5 0A6 6 0 0 0 8.5 6H11.5A6 6 0 0 0 17.5 0";
const MEIO_CIRCULO = "M7 20A3 3 0 0 1 13 20";
const ESCANTEIOS = "M0 0.35A0.35 0.35 0 0 0 0.35 0M20 0.35A0.35 0.35 0 0 1 19.65 0";
const REDE = malhaDaRede();

/** Piso, linhas e gol. Não muda durante a jogada, então desenha uma vez só. */
export const Chao = memo(function Chao({ parte = "ataque" }: { parte?: Parte }) {
  return (
    <>
      <Entorno parte={parte} />
      {parte === "ataque" ? (
        <Metade />
      ) : (
        <>
          <Metade inteira />
          <G transform={`translate(0 ${QUADRA.comprimento}) scale(1 -1)`}>
            <Metade inteira />
          </G>
          <CirculoCentral />
        </>
      )}
    </>
  );
});

function Entorno({ parte }: { parte: Parte }) {
  const { x, y, largura, altura } = ENQUADRAMENTOS[parte === "ataque" ? "ataque" : "inteira"];
  return <Rect x={x} y={y} width={largura} height={altura} fill={cor.entorno} />;
}

/** A metade de cima. A de baixo é ela espelhada, e as duas se encontram na linha do meio. */
function Metade({ inteira = false }: { inteira?: boolean }) {
  const piso = useIdDeSvg();
  const fim = inteira ? MEIO : FIM_DO_PISO;
  const linhas = inteira
    ? LADOS_ATE_O_MEIO + AREA + ESCANTEIOS
    : LADOS + AREA + MEIO_CIRCULO + ESCANTEIOS;
  return (
    <>
      <Defs>
        <LinearGradient id={piso} x1="0" y1="0" x2="0" y2={centimetros(FIM_DO_PISO / fim)}>
          <Stop offset="0" stopColor={cor.piso} />
          <Stop offset="1" stopColor={cor.pisoFundo} />
        </LinearGradient>
      </Defs>
      <Rect width={QUADRA.largura} height={fim} fill={`url(#${piso})`} />
      {FAIXAS.map((x) => (
        <Rect key={x} x={x} width={1} height={fim} fill={cor.linha} opacity={0.028} />
      ))}
      <Path d={`${AREA}Z`} fill={cor.area} />
      {!inteira && <Path d={`${MEIO_CIRCULO}Z`} fill={cor.area} opacity={0.7} />}
      <Path d={linhas} fill="none" stroke={cor.linha} strokeOpacity={0.82} strokeWidth={0.1} />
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
}

function CirculoCentral() {
  const centro = { cx: 10, cy: MEIO };
  const raio = QUADRA.raioDoCirculoCentral;
  return (
    <>
      <Circle {...centro} r={raio} fill={cor.area} opacity={0.7} />
      <Circle
        {...centro}
        r={raio}
        fill="none"
        stroke={cor.linha}
        strokeOpacity={0.82}
        strokeWidth={0.1}
      />
      <Circle {...centro} r={0.15} fill={cor.linha} />
    </>
  );
}

function malhaDaRede(): string {
  const { esquerda, direita } = QUADRA.gol;
  const fios = (de: number, passo: number, quantos: number) =>
    Array.from({ length: quantos }, (_, i) => centimetros(de + i * passo));
  const verticais = fios(esquerda + 0.3, 0.3, 9).map((x) => `M${x} 0V-1.05`);
  const horizontais = fios(-0.25, -0.27, 4).map((y) => `M${esquerda} ${y}H${direita}`);
  return [...verticais, ...horizontais].join("");
}
