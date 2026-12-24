import type { Desenho } from "@/dominio/jogada/jogada";
import { escolherCapa } from "@/dominio/tatica/capa";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TIPO_INICIAL } from "@/dominio/tatica/tipos";

const NOME = "Minha tática";

/** O passo que a pessoa montou vira uma tática dela. */
export function montarGuardada(id: string, desenho: Desenho, outras: readonly Tatica[]): Tatica {
  return {
    id,
    nome: escolherNome(outras.map(({ nome }) => nome)),
    tipo: TIPO_INICIAL,
    capa: escolherCapa(desenho),
    variantes: [{ id: "variante-1", nome: "Principal", quandoUsar: "", desenho }],
  };
}

function escolherNome(usados: readonly string[]): string {
  if (!usados.includes(NOME)) return NOME;
  let numero = 2;
  while (usados.includes(`${NOME} ${numero}`)) numero++;
  return `${NOME} ${numero}`;
}
