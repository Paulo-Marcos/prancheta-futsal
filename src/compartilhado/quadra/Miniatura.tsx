import Svg, { G } from "react-native-svg";
import { ehAdversario, type Desenho, type Peca } from "@/dominio/jogada/jogada";
import { pontoDaBola, quadroApos } from "@/dominio/jogada/quadro";
import type { Ponto } from "@/dominio/quadra/medidas";
import { Chao } from "./Chao";
import { DesenhoDaBola } from "./DesenhoDaBola";
import { DesenhoDaPeca } from "./DesenhoDaPeca";
import { viewBoxDe } from "./enquadramento";
import { Bloqueio, Setas } from "./Setas";

const LARGURA = 14;
const ALTURA = 13.5;

type Props = { desenho: Desenho; passo: number; canto: Ponto };

/** Um passo parado, num desenho só: a lista não anima, então não precisa de camadas. */
export function Miniatura({ desenho, passo, canto: [x, y] }: Props) {
  const quadro = quadroApos(desenho, passo);
  const pecas = Object.entries(quadro.pecas) as [Peca, Ponto][];
  const desenhar = ([peca, ponto]: [Peca, Ponto]) => (
    <G key={peca} transform={`translate(${ponto.join(" ")})`}>
      <DesenhoDaPeca peca={peca} voce={null} />
    </G>
  );
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={viewBoxDe({ x, y, largura: LARGURA, altura: ALTURA })}
      aria-hidden
    >
      <Chao />
      {pecas.filter(([peca]) => ehAdversario(peca)).map(desenhar)}
      <Setas desenho={desenho} passo={passo} voce={null} />
      <Bloqueio desenho={desenho} passo={passo} voce={null} />
      {pecas.filter(([peca]) => !ehAdversario(peca)).map(desenhar)}
      <G transform={`translate(${pontoDaBola(quadro).join(" ")})`}>
        <DesenhoDaBola />
      </G>
    </Svg>
  );
}
