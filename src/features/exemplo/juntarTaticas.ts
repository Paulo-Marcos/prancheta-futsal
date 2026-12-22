import type { Tatica } from "@/dominio/tatica/tatica";
import { TATICAS_DE_EXEMPLO } from "./taticas";

/** O que o aparelho respondeu, ou que ainda não respondeu. */
type Leitura = "lendo" | "falhou" | { taticas: readonly Tatica[] };

/**
 * As táticas da pessoa e as de exemplo. Nulo enquanto as dela não chegam, para ninguém dizer que uma
 * sumiu antes da hora.
 */
export function juntarTaticas(leitura: Leitura): readonly Tatica[] | null {
  if (leitura === "lendo") return null;
  return leitura === "falhou" ? TATICAS_DE_EXEMPLO : [...leitura.taticas, ...TATICAS_DE_EXEMPLO];
}
