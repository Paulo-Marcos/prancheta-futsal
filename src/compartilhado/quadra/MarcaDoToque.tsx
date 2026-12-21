import { Circle, G, Path } from "react-native-svg";
import type { Ponto } from "@/dominio/quadra/medidas";
import { coresDaQuadra as cor } from "./cores";

export type Marca = { toque: Ponto; alvo: Ponto; acertou: boolean };

/** O ponto combinado e a distância até o toque. Fica sob as nossas peças, para não cobrir letra. */
export function PontoCombinado({ toque, alvo }: Marca) {
  return (
    <>
      <Path
        d={`M${toque.join(" ")}L${alvo.join(" ")}`}
        stroke={cor.linha}
        strokeWidth={0.1}
        strokeDasharray="0.22 0.22"
      />
      <G transform={`translate(${alvo.join(" ")})`}>
        <Circle
          r={1.05}
          fill={cor.voce}
          fillOpacity={0.22}
          stroke={cor.voce}
          strokeWidth={0.16}
          strokeDasharray="0.45 0.3"
        />
        <Circle r={0.16} fill={cor.voce} />
      </G>
    </>
  );
}

/** Onde o atleta tocou, por cima de tudo. */
export function ToqueDoAtleta({ toque, acertou }: Marca) {
  return (
    <G transform={`translate(${toque.join(" ")})`}>
      <Circle r={0.5} fill={cor.voce} stroke={cor.entorno} strokeWidth={0.1} />
      {acertou && (
        <Path
          d="M-0.2 0L-0.05 0.16L0.22 -0.16"
          fill="none"
          stroke={cor.entorno}
          strokeWidth={0.13}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </G>
  );
}
