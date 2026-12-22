import { derivarAte, passoVazio, semPassosVazios } from "../jogada/edicao";
import { alternarMarcadores, desenharFormacao, type Formacao } from "../jogada/formacoes";
import type { Desenho, Variante } from "../jogada/jogada";
import { escolherCapa } from "./capa";
import { SISTEMAS, type Tatica, type TipoDeTatica } from "./tatica";

type Nova = { id: string; nome: string; tipo: TipoDeTatica; formacao: Formacao };

export function criarTatica({ id, nome, tipo, formacao }: Nova): Tatica {
  const desenho = alternarMarcadores(desenharFormacao(formacao));
  const sistema = SISTEMAS.find((este) => este === formacao);
  return {
    id,
    nome,
    tipo,
    ...(sistema && { sistema }),
    capa: escolherCapa(desenho),
    variantes: [{ id: "variante-1", nome: "Principal", quandoUsar: "", desenho }],
  };
}

/** A cópia é de quem copiou: mudar uma não mexe na outra. */
export function copiarTatica(original: Tatica, { id, nome }: Pick<Tatica, "id" | "nome">): Tatica {
  return { ...original, id, nome: nome || `${original.nome} (cópia)` };
}

export function trocarDesenho(tatica: Tatica, varianteId: string, desenho: Desenho): Tatica {
  return comVariantes(tatica, (variante) =>
    variante.id === varianteId ? { ...variante, desenho } : variante,
  );
}

export type NovaVariante = { de: string; passo: number; nome: string; quandoUsar: string };

/** Entra no fim da lista e repete a jogada de `de` até o passo pedido. */
export function criarVariante(tatica: Tatica, nova: NovaVariante): { tatica: Tatica; id: string } {
  const { de, passo, nome, quandoUsar } = nova;
  const origem = tatica.variantes.find((variante) => variante.id === de) ?? tatica.variantes[0];
  const id = idLivre(tatica.variantes);
  const desenho = semPassosVazios(derivarAte(origem.desenho, passo));
  return {
    id,
    tatica: { ...tatica, variantes: [...tatica.variantes, { id, nome, quandoUsar, desenho }] },
  };
}

function idLivre(variantes: readonly Variante[]): string {
  let numero = variantes.length + 1;
  while (variantes.some(({ id }) => id === `variante-${numero}`)) numero++;
  return `variante-${numero}`;
}

/** Pronta para gravar: sem passo vazio e com a capa do que foi desenhado. */
export function arrematar(tatica: Tatica): Tatica {
  const limpa = comVariantes(tatica, (variante) => ({
    ...variante,
    desenho: semPassosVazios(variante.desenho),
  }));
  return { ...limpa, capa: escolherCapa(limpa.variantes[0].desenho) };
}

/** O primeiro passo que se perderia ao gravar levando junto o texto que alguém escreveu. */
export function acharPassoSoComTexto(tatica: Tatica): { varianteId: string; passo: number } | null {
  for (const { id, desenho } of tatica.variantes) {
    const indice = desenho.passos.findIndex(
      ({ texto }, i) => texto.trim() !== "" && passoVazio(desenho, i + 1),
    );
    if (indice >= 0) return { varianteId: id, passo: indice + 1 };
  }
  return null;
}

function comVariantes(tatica: Tatica, mudar: (variante: Variante) => Variante): Tatica {
  const [principal, ...outras] = tatica.variantes;
  return { ...tatica, variantes: [mudar(principal), ...outras.map(mudar)] };
}
