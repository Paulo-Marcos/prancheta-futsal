import { Circle, G, Path } from "react-native-svg";
import type { Ponto } from "@/dominio/quadra/medidas";
import { coresDaQuadra as cor } from "./cores";

/** Para onde a resposta vai quando se treina pelo teclado. */
export function Mira({ ponto }: { ponto: Ponto }) {
  return (
    <G transform={`translate(${ponto.join(" ")})`}>
      <Circle
        r={1.05}
        fill={cor.voce}
        fillOpacity={0.18}
        stroke={cor.contorno}
        strokeOpacity={0.6}
        strokeWidth={0.32}
      />
      <Circle r={1.05} fill="none" stroke={cor.voce} strokeWidth={0.18} />
      <Path
        d="M0 -1.55V-0.45M0 0.45V1.55M-1.55 0H-0.45M0.45 0H1.55"
        stroke={cor.voce}
        strokeWidth={0.18}
        strokeLinecap="round"
      />
    </G>
  );
}
