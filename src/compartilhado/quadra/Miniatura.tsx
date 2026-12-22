import Svg, { G } from "react-native-svg";
import { ehAdversario, parteDe, type Desenho, type Peca } from "@/dominio/jogada/jogada";
import { pontoDaBola, quadroApos } from "@/dominio/jogada/quadro";
import { RECORTES, type Ponto } from "@/dominio/quadra/medidas";
import { janelaDaCapa } from "@/dominio/tatica/capa";
import { Chao } from "./Chao";
import { DesenhoDaBola } from "./DesenhoDaBola";
import { DesenhoDaPeca } from "./DesenhoDaPeca";
import { ENQUADRAMENTOS, noPonto, viewBoxDe } from "./enquadramento";
import { Bloqueio, Setas } from "./Setas";

type Props = {
  desenho: Desenho;
  passo: number;
  /** Canto de cima do recorte. Sem ele, aparece a parte toda. */
  canto?: Ponto;
  /** Da linha de cima à de baixo, na largura de meia quadra, no lugar do recorte da capa. */
  trecho?: readonly [de: number, ate: number];
};

/** Um passo parado, num desenho só: a lista não anima, então não precisa de camadas. */
export function Miniatura({ desenho, passo, canto, trecho }: Props) {
  const parte = parteDe(desenho);
  const { escala } = RECORTES[parte];
  const quadro = quadroApos(desenho, passo);
  const pecas = Object.entries(quadro.pecas) as [Peca, Ponto][];
  const desenhar = ([peca, ponto]: [Peca, Ponto]) => (
    <G key={peca} transform={noPonto(ponto, escala)}>
      <DesenhoDaPeca peca={peca} voce={null} />
    </G>
  );
  function recortar() {
    if (trecho) {
      return { ...ENQUADRAMENTOS.ataque, y: trecho[0], altura: trecho[1] - trecho[0] };
    }
    if (canto) return { x: canto[0], y: canto[1], ...janelaDaCapa(parte) };
    return ENQUADRAMENTOS[parte];
  }
  return (
    <Svg width="100%" height="100%" viewBox={viewBoxDe(recortar())} aria-hidden>
      <Chao parte={parte} />
      {pecas.filter(([peca]) => ehAdversario(peca)).map(desenhar)}
      <Setas desenho={desenho} passo={passo} voce={null} />
      <Bloqueio desenho={desenho} passo={passo} voce={null} />
      {pecas.filter(([peca]) => !ehAdversario(peca)).map(desenhar)}
      <G transform={noPonto(pontoDaBola(quadro, parte), escala)}>
        <DesenhoDaBola />
      </G>
    </Svg>
  );
}
