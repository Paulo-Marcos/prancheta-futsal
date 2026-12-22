import { Circle, G, Path } from "react-native-svg";
import type { Ponto } from "@/dominio/quadra/medidas";
import { coresDaQuadra as cor } from "./cores";
import { noPonto } from "./enquadramento";
import { useRecorte } from "./recorte";

/** De quem é a mira. No treino ela é você, amarela; no editor é só um lugar da quadra. */
export type TomDaMira = "voce" | "linha";

/** O ponto que o Enter confirma, para quem usa o teclado. */
export function Mira({ ponto, tom = "voce" }: { ponto: Ponto; tom?: TomDaMira }) {
  const { escala } = useRecorte();
  return (
    <G transform={noPonto(ponto, escala)}>
      <Circle
        r={1.05}
        fill={cor[tom]}
        fillOpacity={0.18}
        stroke={cor.contorno}
        strokeOpacity={0.6}
        strokeWidth={0.32}
      />
      <Circle r={1.05} fill="none" stroke={cor[tom]} strokeWidth={0.18} />
      <Path
        d="M0 -1.55V-0.45M0 0.45V1.55M-1.55 0H-0.45M0.45 0H1.55"
        stroke={cor[tom]}
        strokeWidth={0.18}
        strokeLinecap="round"
      />
    </G>
  );
}
