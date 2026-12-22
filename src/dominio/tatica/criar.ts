import { derivarAte, passoEmBranco, passoVazio, semPassosVazios } from "../jogada/edicao";
import { comecarDesenho, type Formacao } from "../jogada/formacoes";
import type { Desenho, Variante } from "../jogada/jogada";
import type { Parte } from "../quadra/medidas";
import { escolherCapa } from "./capa";
import { LIMITES } from "./limites";
import { SISTEMAS, type Tatica } from "./tatica";
import { cortarTexto } from "./textos";

type Nova = { id: string; nome: string; tipo: string; parte?: Parte; formacao: Formacao };

export function criarTatica({ id, nome, tipo, parte, formacao }: Nova): Tatica {
  const desenho = comecarDesenho(formacao, parte);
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
  return { ...original, id, nome: nome || nomearCopia(original.nome, LIMITES.nome) };
}

const COPIA = " (cópia)";
/** O nome comprido encolhe, para o aviso de que é cópia caber. */
export function nomearCopia(nome: string, maximo: number): string {
  return cortarTexto(nome, maximo - COPIA.length).trimEnd() + COPIA;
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

/** O que a pessoa fez até aqui, pronto para gravar ou não. Só o passo aberto em branco não conta. */
export function semPassosEmBranco(tatica: Tatica): Tatica {
  return comVariantes(tatica, ({ desenho, ...variante }) => ({
    ...variante,
    desenho: {
      ...desenho,
      passos: desenho.passos.filter((_, i) => !passoEmBranco(desenho, i + 1)),
    },
  }));
}

export type PassoPerdido = { varianteId: string; passo: number; so: "texto" | "bloqueio" };

/** O primeiro passo que se perderia ao gravar levando junto o que alguém fez nele. */
export function acharPassoPerdido(tatica: Tatica): PassoPerdido | null {
  for (const { id, desenho } of tatica.variantes) {
    const indice = desenho.passos.findIndex(
      (_, i) => passoVazio(desenho, i + 1) && !passoEmBranco(desenho, i + 1),
    );
    const perdido = desenho.passos[indice];
    if (perdido) {
      return { varianteId: id, passo: indice + 1, so: perdido.texto.trim() ? "texto" : "bloqueio" };
    }
  }
  return null;
}

function comVariantes(tatica: Tatica, mudar: (variante: Variante) => Variante): Tatica {
  const [principal, ...outras] = tatica.variantes;
  return { ...tatica, variantes: [mudar(principal), ...outras.map(mudar)] };
}
