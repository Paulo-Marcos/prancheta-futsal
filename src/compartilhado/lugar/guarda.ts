import { guardarODeOutraAba } from "@/infraestrutura/equipe/resgate";
import {
  descartarRascunho,
  guardarRascunho,
  type DeQuem,
  type Rascunho,
} from "@/infraestrutura/equipe/rascunhos";
import type { GuardaDoRascunho, Pedido } from "./useGuarda";

/** O que esta tela já fez: a revisão que cada gravação deixou, e de quais olhou se outra aba mexeu. */
export type Memoria = {
  gravadas: Map<string, string | null>;
  conferidas: Map<string, Promise<unknown>>;
};

/** `useGuarda` numa equipe. */
export function montarGuarda<T extends { id: string }>(
  { tipo, lugar, deQuem, guardarNoLugar }: Pedido<T> & { deQuem: DeQuem },
  { gravadas, conferidas }: Memoria,
) {
  const acharAberto = (id: string) => lugar?.rascunhos.find(({ registro }) => registro.id === id);
  function acharPartida(id: string): string | null {
    const gravada = gravadas.get(id);
    if (gravada !== undefined) return gravada;
    const aberto = acharAberto(id);
    return aberto ? aberto.revisao : (lugar?.revisoes.get(id) ?? null);
  }

  /** Uma vez por edição: duas abas mexendo na mesma tática não enchem o celular de cópias. */
  function conferirOutraAba(id: string): Promise<unknown> {
    const feita =
      conferidas.get(id) ??
      guardarODeOutraAba({ ...deQuem, tipo, id }, acharAberto(id)).catch(() => undefined);
    conferidas.set(id, feita);
    return feita;
  }

  return {
    async guardar(registro: T): Promise<boolean> {
      await conferirOutraAba(registro.id);
      const guardou = await guardarNoLugar(registro, acharPartida(registro.id));
      if (guardou === "recusou") return false;
      gravadas.set(registro.id, guardou.revisao);
      return true;
    },
    rascunhoDe: (id: string): GuardaDoRascunho<T> => ({
      async guardar(registro) {
        await conferirOutraAba(id);
        const revisao = acharPartida(id);
        const rascunho = { tipo, registro, revisao, pronto: false } as unknown as Rascunho;
        return guardarRascunho(deQuem, rascunho).catch(() => false);
      },
      descartar: () =>
        descartarRascunho({ ...deQuem, tipo, id }, acharAberto(id)).catch(() => undefined),
    }),
  };
}
