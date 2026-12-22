import { createContext, use } from "react";
import { RECORTES, type Parte } from "@/dominio/quadra/medidas";
import { ENQUADRAMENTOS } from "./enquadramento";

/**
 * A parte da quadra que a moldura mostra. Tudo o que se desenha ou se toca dentro dela lê daqui: chão,
 * peças, setas e dedo não têm como usar medidas diferentes.
 */
export const ParteDaMoldura = createContext<Parte>("ataque");

export function useRecorte() {
  const parte = use(ParteDaMoldura);
  return { parte, enquadramento: ENQUADRAMENTOS[parte], escala: RECORTES[parte].escala };
}
