import { guardar, ler } from "../aparelho/memoria";
import { PREFIXO_DA_CONTA } from "./daConta";

/**
 * Os ids, no celular, do que já foi levado para uma equipe. O que foi levado e não está mais lá, a equipe
 * apagou: não volta sem a pessoa pedir.
 */
export const chaveDasLevadas = (equipeId: string) => `${PREFIXO_DA_CONTA}levadas:${equipeId}`;

export async function lerLevadas(equipeId: string): Promise<ReadonlySet<string>> {
  try {
    return new Set(JSON.parse((await ler(chaveDasLevadas(equipeId))) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

/** Não conseguir guardar só custa oferecer de novo o que a equipe apagou. */
export async function anotarLevada(equipeId: string, id: string): Promise<void> {
  const ids = [...(await lerLevadas(equipeId)), id];
  await guardar(chaveDasLevadas(equipeId), JSON.stringify([...new Set(ids)]));
}
