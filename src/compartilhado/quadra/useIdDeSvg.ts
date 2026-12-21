import { useId } from "react";

/** Gradiente em SVG é achado pelo id na página inteira: cada desenho precisa do seu. */
export function useIdDeSvg(): string {
  return `q${useId().replace(/\W/g, "")}`;
}
