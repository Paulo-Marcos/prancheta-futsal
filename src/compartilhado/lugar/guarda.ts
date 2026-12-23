import {
  descartarRascunho,
  guardarRascunho,
  type DeQuem,
  type Rascunho,
} from "@/infraestrutura/equipe/rascunhos";
import type { GuardaDoRascunho, Pedido } from "./useGuarda";

/** `useGuarda` numa equipe. `gravadas` é a revisão que cada gravação desta tela deixou. */
export function montarGuarda<T extends { id: string }>(
  { tipo, lugar, deQuem, guardarNoLugar }: Pedido<T> & { deQuem: DeQuem },
  gravadas: Map<string, string | null>,
) {
  const acharAberto = (id: string) => lugar?.rascunhos.find(({ registro }) => registro.id === id);
  function acharPartida(id: string): string | null {
    const gravada = gravadas.get(id);
    if (gravada !== undefined) return gravada;
    const aberto = acharAberto(id);
    return aberto ? aberto.revisao : (lugar?.revisoes.get(id) ?? null);
  }

  return {
    async guardar(registro: T): Promise<boolean> {
      const guardou = await guardarNoLugar(registro, acharPartida(registro.id));
      if (guardou === "recusou") return false;
      gravadas.set(registro.id, guardou.revisao);
      return true;
    },
    rascunhoDe: (id: string): GuardaDoRascunho<T> => ({
      guardar: (registro) => {
        const revisao = acharPartida(id);
        const rascunho = { tipo, registro, revisao, pronto: false } as unknown as Rascunho;
        return guardarRascunho(deQuem, rascunho).catch(() => false);
      },
      descartar: () =>
        descartarRascunho({ ...deQuem, tipo, id }, acharAberto(id)).catch(() => undefined),
    }),
  };
}
