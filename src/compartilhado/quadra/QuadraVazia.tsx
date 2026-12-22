import Svg from "react-native-svg";
import type { Parte } from "@/dominio/quadra/medidas";
import { Chao } from "./Chao";
import { ENQUADRAMENTOS, proporcaoDe, viewBoxDe } from "./enquadramento";

/** Só o chão, em tamanho de ícone: mostra que parte da quadra é cada uma. */
export function QuadraVazia({ parte, altura }: { parte: Parte; altura: number }) {
  return (
    <Svg
      width={altura * proporcaoDe(parte)}
      height={altura}
      viewBox={viewBoxDe(ENQUADRAMENTOS[parte])}
      style={{ borderRadius: 5, overflow: "hidden" }}
      aria-hidden
    >
      <Chao parte={parte} />
    </Svg>
  );
}
