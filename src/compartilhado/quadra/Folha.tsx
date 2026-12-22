import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import Svg from "react-native-svg";
import { viewBoxDe } from "./enquadramento";
import { useRecorte } from "./recorte";

/** Uma camada de desenho do tamanho da quadra, com medidas em metros. */
export function Folha({ children }: { children: ReactNode }) {
  const { enquadramento } = useRecorte();
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      viewBox={viewBoxDe(enquadramento)}
    >
      {children}
    </Svg>
  );
}
