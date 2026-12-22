import { Circle, G, Path } from "react-native-svg";
import type { Ponto } from "@/dominio/quadra/medidas";
import { coresDaQuadra as cor } from "./cores";
import { noPonto } from "./enquadramento";
import { useRecorte } from "./recorte";

export type Marca = {
  toque: Ponto;
  alvo: Ponto;
  acertou: boolean;
  /** Respondeu "Fico parado": não houve toque, e a marca taparia a letra da peça. */
  semToque?: boolean;
};

/** O ponto combinado e a distância até o toque. Fica sob as nossas peças, para não cobrir letra. */
export function PontoCombinado({ toque, alvo, acertou }: Marca) {
  const { escala } = useRecorte();
  const distancia = `M${toque.join(" ")}L${alvo.join(" ")}`;
  return (
    <>
      {acertou ? (
        <Path
          d={distancia}
          stroke={cor.linha}
          strokeWidth={0.1 * escala}
          strokeDasharray="0.22 0.22"
        />
      ) : (
        <G strokeDasharray="0.4 0.4" strokeLinecap="round">
          <Path
            d={distancia}
            stroke={cor.contorno}
            strokeOpacity={0.5}
            strokeWidth={0.26 * escala}
          />
          <Path d={distancia} stroke={cor.voce} strokeWidth={0.13 * escala} />
        </G>
      )}
      <G transform={noPonto(alvo, escala)}>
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
export function ToqueDoAtleta({ toque, acertou, semToque }: Marca) {
  const { escala } = useRecorte();
  if (semToque) return null;
  return (
    <G transform={noPonto(toque, escala)}>
      <Circle r={0.5} fill={cor.voce} stroke={cor.contorno} strokeWidth={0.1} />
      <Path
        d={
          acertou ? "M-0.2 0L-0.05 0.16L0.22 -0.16" : "M-0.18 -0.18L0.18 0.18M0.18 -0.18L-0.18 0.18"
        }
        fill="none"
        stroke={cor.contorno}
        strokeWidth={0.13}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </G>
  );
}
