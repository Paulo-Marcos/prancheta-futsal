import { memo } from "react";
import { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { parteDe, type Desenho, type Posicao } from "@/dominio/jogada/jogada";
import {
  barraDoBloqueio,
  rastrosDoPasso,
  type DonoDoRastro,
  type Rastro,
} from "@/dominio/jogada/rastro";
import { aparar, direcaoFinal, ondular, type TipoDeTrajetoria } from "@/dominio/jogada/trajetoria";
import { RECORTES } from "@/dominio/quadra/medidas";
import { coresDaQuadra as cor } from "./cores";
import { caminhoSvg, centimetros, noPonto } from "./enquadramento";
import { useIdDeSvg } from "./useIdDeSvg";

const COR: Record<DonoDoRastro, string> = {
  adversario: cor.setaDoAdversario,
  nossa: cor.linha,
  voce: cor.voce,
};
/** A seta nasce mais fraca e firma no meio: mostra o sentido sem precisar olhar a ponta. */
const OPACIDADE_NA_SAIDA: Record<DonoDoRastro, number> = {
  adversario: 0.4,
  nossa: 0.65,
  voce: 0.88,
};

const GROSSURA: Record<TipoDeTrajetoria, number> = {
  corrida: 0.22,
  conducao: 0.22,
  passe: 0.2,
  chute: 0.34,
};
const PONTA: Record<TipoDeTrajetoria, number> = {
  corrida: 1.08,
  conducao: 1.08,
  passe: 1.08,
  chute: 1.35,
};
/** O passe dele é tracejado: na grossura da corrida, sumiria. */
const DO_ADVERSARIO = { corrida: 0.1, passe: 0.16, ponta: 0.62 };
const ONDA = { amplitude: 0.34, comprimento: 1.15 };
const TRACO_DO_PASSE = "0.5 0.48";

type Props = { desenho: Desenho; passo: number; voce: Posicao | null };

/** Tudo o que se mexe neste passo, com a marca de onde cada peça saiu. */
export const Setas = memo(function Setas({ desenho, passo, voce }: Props) {
  const { escala } = RECORTES[parteDe(desenho)];
  return rastrosDoPasso(desenho, passo, voce).map((rastro) => (
    <G key={rastro.peca}>
      {rastro.origem && (
        <PosicaoAnterior dono={rastro.dono} origem={rastro.origem} escala={escala} />
      )}
      {rastro.pontos.length > 0 && <Seta {...rastro} escala={escala} />}
    </G>
  ));
});

type PropsDaPosicao = Required<Pick<Rastro, "dono" | "origem">> & { escala: number };

function PosicaoAnterior({ dono, origem, escala }: PropsDaPosicao) {
  const adversario = dono === "adversario";
  return (
    <Circle
      cx={origem[0]}
      cy={origem[1]}
      r={(adversario ? 0.6 : 0.86) * escala}
      fill={adversario ? "none" : cor.contorno}
      fillOpacity={0.22}
      stroke={COR[dono]}
      strokeOpacity={0.75}
      strokeWidth={0.09}
      strokeDasharray="0.26 0.22"
    />
  );
}

type PropsDaSeta = Pick<Rastro, "pontos" | "tipo" | "dono"> & { escala?: number };

export function Seta({ pontos, tipo, dono, escala = 1 }: PropsDaSeta) {
  const id = useIdDeSvg();
  const adversario = dono === "adversario";
  const passe = tipo === "passe";
  const doAdversario = passe ? DO_ADVERSARIO.passe : DO_ADVERSARIO.corrida;
  const grossura = centimetros((adversario ? doAdversario : GROSSURA[tipo]) * escala);
  const ponta = centimetros((adversario ? DO_ADVERSARIO.ponta : PONTA[tipo]) * escala);
  // O corpo para antes do fim para não aparecer por baixo da ponta.
  const corpo = aparar(pontos, 0, ponta * 0.7);
  const inicio = pontos[0];
  const fim = pontos.at(-1);
  if (corpo.length === 0 || !inicio || !fim) return null;

  const linha = tipo === "conducao" ? ondular(corpo, ONDA.amplitude, ONDA.comprimento) : corpo;
  const [dx, dy] = direcaoFinal(pontos);
  const angulo = centimetros((Math.atan2(dy, dx) * 180) / Math.PI);
  const traco = {
    d: caminhoSvg(linha),
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    ...(passe && { strokeDasharray: TRACO_DO_PASSE }),
  } as const;
  return (
    <>
      {!passe && (
        <Defs>
          <LinearGradient
            id={id}
            gradientUnits="userSpaceOnUse"
            x1={inicio[0]}
            y1={inicio[1]}
            x2={fim[0]}
            y2={fim[1]}
          >
            <Stop offset="0" stopColor={COR[dono]} stopOpacity={OPACIDADE_NA_SAIDA[dono]} />
            <Stop offset="0.55" stopColor={COR[dono]} />
          </LinearGradient>
        </Defs>
      )}
      {!adversario && (
        <Path {...traco} stroke={cor.contorno} strokeOpacity={0.5} strokeWidth={grossura + 0.16} />
      )}
      <Path {...traco} stroke={passe ? COR[dono] : `url(#${id})`} strokeWidth={grossura} />
      <Path
        transform={`translate(${centimetros(fim[0])} ${centimetros(fim[1])}) rotate(${angulo})`}
        d={pontaDaSeta(ponta)}
        fill={COR[dono]}
        stroke={cor.contorno}
        strokeOpacity={adversario ? 0 : 0.55}
        strokeWidth={0.09}
        strokeLinejoin="round"
      />
    </>
  );
}

function pontaDaSeta(tamanho: number): string {
  const meia = centimetros(tamanho * 0.5);
  return `M0 0L${-tamanho} ${meia}Q${centimetros(-tamanho * 0.72)} 0 ${-tamanho} ${-meia}Z`;
}

/** Distância da barra ao centro de quem bloqueia. Quem é você tem anel, que taparia a barra. */
const FOLGA_DA_BARRA = { nossa: 1.1, voce: 1.4 };

export const Bloqueio = memo(function Bloqueio({ desenho, passo, voce }: Props) {
  const barra = barraDoBloqueio(desenho, passo);
  if (!barra) return null;
  const { escala } = RECORTES[parteDe(desenho)];
  return (
    <G transform={`${noPonto(barra.centro, escala)} rotate(${centimetros(barra.angulo)})`}>
      <Rect
        x={barra.quem === voce ? FOLGA_DA_BARRA.voce : FOLGA_DA_BARRA.nossa}
        y={-1.15}
        width={0.4}
        height={2.3}
        rx={0.2}
        fill={cor.linha}
        stroke={cor.contorno}
        strokeWidth={0.1}
      />
    </G>
  );
});
