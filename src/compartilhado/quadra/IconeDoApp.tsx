import Svg, { G, Path, Rect } from "react-native-svg";
import { aparar } from "@/dominio/jogada/trajetoria";
import { misturar, type Ponto } from "@/dominio/quadra/medidas";
import { coresDaQuadra as cor } from "./cores";
import { DesenhoDaBola } from "./DesenhoDaBola";
import { Seta } from "./Setas";

const LADO = 96;
const CORRIDA = curva([2.6, 0.4], [5.1, -0.8], [7, -3]);

/** O mesmo desenho dos arquivos em assets/, que são gerados a partir dele. */
export function IconeDoApp() {
  return (
    <Svg
      width={LADO}
      height={LADO}
      viewBox={`0 0 ${LADO} ${LADO}`}
      style={{ borderRadius: 22, overflow: "hidden" }}
      role="img"
      aria-label="Ícone do Prancheta"
    >
      <Rect width={LADO} height={LADO} fill="#2A6BCC" />
      <Path
        d="M8 0A40 40 0 0 0 88 0"
        fill={cor.area}
        stroke={cor.linha}
        strokeWidth={2.6}
        strokeOpacity={0.85}
      />
      <G transform="translate(-22 92) scale(12.5)">
        <Seta pontos={aparar(CORRIDA, 0, 0.2)} tipo="corrida" dono="voce" />
      </G>
      <G transform="translate(68 34) scale(24)">
        <DesenhoDaBola />
      </G>
    </Svg>
  );
}

function curva(de: Ponto, via: Ponto, ate: Ponto): Ponto[] {
  return Array.from({ length: 17 }, (_, i) => {
    const t = i / 16;
    return misturar(misturar(de, via, t), misturar(via, ate, t), t);
  });
}
