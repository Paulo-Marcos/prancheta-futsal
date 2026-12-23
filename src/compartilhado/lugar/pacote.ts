import type { ComponentType } from "react";

export type Telas = typeof import("./telas");
/** O que uma equipe pede ao app: guardar e ler as coisas dela, e as telas que só ela tem. */
export type Pacote = typeof import("@/infraestrutura/equipe/repositorio") &
  Telas & {
    montarGuarda: typeof import("./guarda").montarGuarda;
    montarLista: typeof import("./montarLista").montarLista;
    /** Só se escreve com a equipe, mas quem o usa também existe sem ela. */
    resumirRecusa: typeof import("./frases").resumirRecusa;
    TelaDeLevar: ComponentType<{ equipeId?: string; taticaId?: string }>;
    retomarTatica: typeof import("@/dominio/equipe/documento").retomarTatica;
  };

/**
 * Este código só chega ao celular de quem tem equipe: na abertura de todo mundo fica o que descobre se
 * há uma (`abertura.ts`). Daqui para fora só vão tipos; um `import` comum de qualquer parte dele traria
 * o peso de volta para a primeira tela. Quem sabe buscá-lo é o app, que liga os dois ao abrir.
 */
let buscar: (() => Promise<Pacote>) | null = null;
let aberto: Pacote | null = null;

export function ligarPacote(como: () => Promise<Pacote>): void {
  buscar = como;
  aberto = null;
}

/** O código não chegou. O que é da pessoa está onde estava, e pedir de novo busca outra vez. */
export class FaltouParte extends Error {}

/** Falha com `FaltouParte`. */
export async function buscarPacote(): Promise<Pacote> {
  if (aberto) return aberto;
  try {
    return (aberto = await buscar!());
  } catch {
    throw new FaltouParte();
  }
}

/** Nulo se ainda não chegou. */
export const pacoteAberto = (): Pacote | null => aberto;

/** Só para quem já tem um `Lugar` ou uma `Saida` na mão: eles vêm deste código. */
export function pacote(): Pacote {
  if (!aberto) throw new Error("A tela da equipe veio antes do código dela.");
  return aberto;
}
