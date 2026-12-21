import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import Svg from "react-native-svg";
import { METADE_DE_ATAQUE, viewBoxDe } from "./enquadramento";

/** Uma camada de desenho do tamanho da quadra, com medidas em metros. */
export function Folha({ children }: { children: ReactNode }) {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      viewBox={viewBoxDe(METADE_DE_ATAQUE)}
    >
      {children}
    </Svg>
  );
}
