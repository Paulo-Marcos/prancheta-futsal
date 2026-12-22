import Svg, { G } from "react-native-svg";
import { ehAdversario, type Desenho, type Peca } from "@/dominio/jogada/jogada";
import { pontoDaBola, quadroApos } from "@/dominio/jogada/quadro";
import type { Ponto } from "@/dominio/quadra/medidas";
import { JANELA_DA_CAPA } from "@/dominio/tatica/capa";
import { Chao } from "./Chao";
import { DesenhoDaBola } from "./DesenhoDaBola";
import { DesenhoDaPeca } from "./DesenhoDaPeca";
import { METADE_DE_ATAQUE, viewBoxDe } from "./enquadramento";
import { Bloqueio, Setas } from "./Setas";

type Props = {
  desenho: Desenho;
  passo: number;
  /** Canto de cima do recorte. Sem ele, aparece a metade de ataque inteira. */
  canto?: Ponto;
};

/** Um passo parado, num desenho só: a lista não anima, então não precisa de camadas. */
export function Miniatura({ desenho, passo, canto }: Props) {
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
      viewBox={viewBoxDe(
        canto ? { x: canto[0], y: canto[1], ...JANELA_DA_CAPA } : METADE_DE_ATAQUE,
      )}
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
