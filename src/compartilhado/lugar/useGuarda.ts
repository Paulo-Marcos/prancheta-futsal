import { useRef } from "react";
import type { Guardou } from "@/infraestrutura/equipe/doLugar";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import {
  apagarRascunho,
  guardarRascunho,
  type Alvo,
  type Rascunho,
} from "@/infraestrutura/equipe/rascunhos";

/** O que fica guardado enquanto a pessoa edita, para fechar o app no meio não perder nada. */
export type GuardaDoRascunho<T> = {
  guardar: (registro: T) => Promise<unknown>;
  descartar: () => Promise<unknown>;
};

type Pedido<T> = {
  tipo: Alvo["tipo"];
  lugar: Lugar | null;
  guardarNoLugar: (registro: T, revisao: string | null) => Promise<Guardou>;
};

/**
 * Guarda uma edição sabendo de que revisão ela partiu. Salvar duas vezes seguidas parte, na segunda, do
 * que a primeira gravou: sem isso, a pessoa entraria em conflito com ela mesma.
 */
export function useGuarda<T extends { id: string }>({ tipo, lugar, guardarNoLugar }: Pedido<T>) {
  const gravadas = useRef(new Map<string, string | null>());
  const equipeId = lugar?.equipe?.id;

  function acharPartida(id: string): string | null {
    const gravada = gravadas.current.get(id);
    if (gravada !== undefined) return gravada;
    const rascunho = lugar?.rascunhos.find(({ registro }) => registro.id === id);
    return rascunho ? rascunho.revisao : (lugar?.revisoes.get(id) ?? null);
  }

  return {
    /** Diz se guardou. */
    async guardar(registro: T): Promise<boolean> {
      const guardou = await guardarNoLugar(registro, acharPartida(registro.id));
      if (guardou === "recusou") return false;
      gravadas.current.set(registro.id, guardou.revisao);
      return true;
    },
    /** Só na equipe: no aparelho, salvar não depende de ninguém. */
    rascunhoDe: (id: string): GuardaDoRascunho<T> | undefined =>
      equipeId === undefined
        ? undefined
        : {
            guardar: (registro) => {
              const revisao = acharPartida(id);
              const rascunho = { tipo, registro, revisao, pronto: false } as unknown as Rascunho;
              return guardarRascunho(equipeId, rascunho).catch(() => false);
            },
            descartar: () => apagarRascunho({ equipeId, tipo, id }).catch(() => undefined),
          },
  };
}
