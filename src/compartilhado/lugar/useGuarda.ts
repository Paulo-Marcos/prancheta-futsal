import { useState } from "react";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import type { Alvo } from "@/infraestrutura/equipe/rascunhos";
import type { Guardou } from "@/infraestrutura/equipe/soNoAparelho";
import type { Memoria } from "./guarda";
import { acharDeQuem } from "./lugar";
import { pacote } from "./pacote";

/** O que fica guardado enquanto a pessoa edita, para fechar o app no meio não perder nada. */
export type GuardaDoRascunho<T> = {
  guardar: (registro: T) => Promise<unknown>;
  descartar: () => Promise<unknown>;
};

export type Pedido<T> = {
  tipo: Alvo["tipo"];
  lugar: Lugar | null;
  guardarNoLugar: (registro: T, revisao: string | null) => Promise<Guardou>;
};

type Guarda<T> = {
  /** Diz se guardou. */
  guardar: (registro: T) => Promise<boolean>;
  /** Só na equipe: no aparelho, salvar não depende de ninguém. */
  rascunhoDe: (id: string) => GuardaDoRascunho<T> | undefined;
};

/**
 * Guarda uma edição sabendo de que revisão ela partiu. Salvar duas vezes seguidas parte, na segunda, do
 * que a primeira gravou: sem isso, a pessoa entraria em conflito com ela mesma.
 */
export function useGuarda<T extends { id: string }>(pedido: Pedido<T>): Guarda<T> {
  const [memoria] = useState<Memoria>(() => ({ gravadas: new Map(), conferidas: new Map() }));
  const deQuem = acharDeQuem(pedido.lugar);
  if (deQuem) return pacote().montarGuarda({ ...pedido, deQuem }, memoria);
  return {
    guardar: async (registro) => (await pedido.guardarNoLugar(registro, null)) !== "recusou",
    rascunhoDe: () => undefined,
  };
}
