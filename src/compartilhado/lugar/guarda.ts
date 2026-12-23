import { apagarRascunho, guardarRascunho, type Rascunho } from "@/infraestrutura/equipe/rascunhos";
import type { GuardaDoRascunho, Pedido } from "./useGuarda";

/** `useGuarda` numa equipe. `gravadas` é a revisão que cada gravação desta tela deixou. */
export function montarGuarda<T extends { id: string }>(
  { tipo, lugar, equipeId, guardarNoLugar }: Pedido<T> & { equipeId: string },
  gravadas: Map<string, string | null>,
) {
  function acharPartida(id: string): string | null {
    const gravada = gravadas.get(id);
    if (gravada !== undefined) return gravada;
    const rascunho = lugar?.rascunhos.find(({ registro }) => registro.id === id);
    return rascunho ? rascunho.revisao : (lugar?.revisoes.get(id) ?? null);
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
        return guardarRascunho(equipeId, rascunho).catch(() => false);
      },
      descartar: () => apagarRascunho({ equipeId, tipo, id }).catch(() => undefined),
    }),
  };
}
