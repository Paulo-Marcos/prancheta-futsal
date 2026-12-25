import { useEffect, useState, useSyncExternalStore } from "react";
import type { Equipe } from "@/dominio/equipe/equipe";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { mostrarOLugar } from "@/infraestrutura/equipe/mostrarOLugar";
import { pacoteAberto } from "./pacote";

/** A equipe de que a lista é, ou nula em "Só neste celular". Enquanto lê, a da leitura anterior. */
export function useEquipeDaLista(lendo: boolean, lugar: Lugar | null): Equipe | null {
  useEffect(() => {
    if (!lendo) mostrarOLugar();
  }, [lendo]);
  // Quem sai daqui antes de a leitura acabar também precisa dos links.
  useEffect(() => mostrarOLugar, []);
  return (lendo ? pacoteAberto()?.lerUltimaEquipe() : lugar?.equipe) ?? null;
}

const semOuvir = () => () => {};
const sim = () => true;
const nao = () => false;

/**
 * Se a lista abriu, dentro do app, sem se saber de que lugar ela é. Mostrar enquanto isso o que é do
 * celular faria tudo trocar logo depois. A página exportada, em que quem cuida disso é o `<head>`, tem de
 * começar igual ao que foi exportado, mesmo que o código da equipe chegue antes.
 */
export function useSemSaberDeQuem(lendo: boolean): boolean {
  const dentroDoApp = useSyncExternalStore(semOuvir, sim, nao);
  const [aoAbrir] = useState(() => {
    const aberto = pacoteAberto();
    return dentroDoApp && aberto !== null && aberto.lerUltimaEquipe() === undefined;
  });
  return lendo && aoAbrir;
}
