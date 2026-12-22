import { filtrarTaticas, type Tatica } from "./tatica";

/** O que a pessoa marcou neste aparelho, pelo id da tática. Não faz parte dela: não vai na cópia nem no link. */
export type Marcas = { estudadas: ReadonlySet<string>; arquivadas: ReadonlySet<string> };
export const SEM_MARCAS: Marcas = { estudadas: new Set(), arquivadas: new Set() };

export type Situacao = "todas" | "falta estudar" | "estudadas" | "arquivadas";
/** O que a lista mostra. É uma escolha só: a situação ou o tipo, nunca os dois. */
export type Mostrar = Situacao | `tipo:${string}`;
export type Procura = { busca: string; mostrar: Mostrar };

export const mostrarTipo = (tipo: string): Mostrar => `tipo:${tipo}`;

/** As que aparecem na lista e no roteiro. As arquivadas continuam abrindo por onde já estavam. */
export function tirarArquivadas(
  taticas: readonly Tatica[],
  arquivadas: Marcas["arquivadas"],
): Tatica[] {
  return taticas.filter(({ id }) => !arquivadas.has(id));
}

/** O tipo escolhido, ou nulo se a escolha é outra. */
export function tipoMostrado(mostrar: Mostrar): string | null {
  return mostrar.startsWith("tipo:") ? mostrar.slice("tipo:".length) : null;
}

export function procurarNaLista(
  taticas: readonly Tatica[],
  { estudadas, arquivadas }: Marcas,
  { busca, mostrar }: Procura,
): Tatica[] {
  return filtrarTaticas(taticas, { busca, tipo: tipoMostrado(mostrar) }).filter(({ id }) => {
    // A arquivada só aparece em Arquivadas, e nenhuma outra conta com ela.
    if (arquivadas.has(id) !== (mostrar === "arquivadas")) return false;
    if (mostrar === "falta estudar") return !estudadas.has(id);
    return mostrar !== "estudadas" || estudadas.has(id);
  });
}
