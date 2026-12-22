import { useEffect } from "react";
import type { Equipe } from "@/dominio/equipe/equipe";
import { lerUltimaEquipe, type Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { mostrarOLugar } from "@/infraestrutura/equipe/naAbertura";

/** A equipe de que a lista é, ou nula em "Só neste celular". Enquanto lê, a da leitura anterior. */
export function useEquipeDaLista(lendo: boolean, lugar: Lugar | null): Equipe | null {
  useEffect(() => {
    if (!lendo) mostrarOLugar();
  }, [lendo]);
  // Quem sai daqui antes de a leitura acabar também precisa dos links.
  useEffect(() => mostrarOLugar, []);
  return lendo ? lerUltimaEquipe() : (lugar?.equipe ?? null);
}
