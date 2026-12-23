import type { Marcas } from "@/dominio/tatica/lista";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TATICAS_DE_EXEMPLO } from "./taticas";

/** O que o aparelho respondeu, ou que ainda não respondeu. */
type Leitura = "lendo" | "falhou" | "faltou parte" | { taticas: readonly Tatica[] };

/**
 * As táticas da pessoa e as de exemplo. Nulo enquanto as dela não chegam, para ninguém dizer que uma
 * sumiu antes da hora.
 */
export function juntarTaticas(leitura: Leitura): readonly Tatica[] | null {
  if (leitura === "lendo") return null;
  return typeof leitura === "string"
    ? TATICAS_DE_EXEMPLO
    : [...leitura.taticas, ...TATICAS_DE_EXEMPLO];
}

/**
 * As que não se escolhem para um treino: as arquivadas e, na equipe, as de exemplo, que são só de quem
 * está no celular. Um treino levado para lá que já cita uma continua mostrando.
 */
export function acharForaDaEscolha({ arquivadas }: Marcas, naEquipe: boolean): ReadonlySet<string> {
  return naEquipe
    ? new Set([...arquivadas, ...TATICAS_DE_EXEMPLO.map(({ id }) => id)])
    : arquivadas;
}
