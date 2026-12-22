import type { Variante } from "../jogada/jogada";
import type { Tatica } from "../tatica/tatica";
import { limparLinha } from "../tatica/textos";
import type { Item, ItemDeTatica } from "./treino";

type Roteiro = readonly Item[];

export const MINUTOS = { passo: 5, minimo: 5, maximo: 180, inicial: 15 } as const;

export type Escolha = {
  tatica: Pick<Tatica, "id" | "nome">;
  variante: Pick<Variante, "id" | "nome">;
};

/** Entram no fim, na ordem dada. */
export function colocarTaticas(roteiro: Roteiro, escolhas: readonly Escolha[]): Roteiro {
  return escolhas.reduce<Roteiro>(
    (atual, { tatica, variante }) => [
      ...atual,
      {
        id: idLivre(atual),
        tipo: "tatica",
        minutos: MINUTOS.inicial,
        tatica: { id: tatica.id, nome: tatica.nome },
        variante: { id: variante.id, nome: variante.nome },
      },
    ],
    roteiro,
  );
}

export function colocarAtividade(
  roteiro: Roteiro,
  { nome, minutos }: { nome: string; minutos: number },
): Roteiro {
  return [
    ...roteiro,
    { id: idLivre(roteiro), tipo: "atividade", nome: limparLinha(nome), minutos },
  ];
}

/** Leva o item para a posição pedida, contada do zero. Fora da lista, fica na ponta. */
export function moverItem(roteiro: Roteiro, id: string, para: number): Roteiro {
  const de = roteiro.findIndex((item) => item.id === id);
  const destino = Math.min(Math.max(para, 0), roteiro.length - 1);
  if (de < 0 || de === destino) return roteiro;
  const outros = roteiro.filter((item) => item.id !== id);
  return [...outros.slice(0, destino), roteiro[de]!, ...outros.slice(destino)];
}

export function trocarMinutos(roteiro: Roteiro, id: string, minutos: number): Roteiro {
  return roteiro.map((item) => (item.id === id ? { ...item, minutos } : item));
}

export function tirarItem(roteiro: Roteiro, id: string): Roteiro {
  return roteiro.filter((item) => item.id !== id);
}

export function somarMinutos(roteiro: Roteiro): number {
  return roteiro.reduce((soma, { minutos }) => soma + minutos, 0);
}

export type Achada = { tatica: Tatica; variante: Variante };

/** A tática e a variante de um item, ou nulo se uma das duas não está mais no aparelho. */
export function acharTaticaDoItem(item: ItemDeTatica, taticas: readonly Tatica[]): Achada | null {
  const tatica = taticas.find(({ id }) => id === item.tatica.id);
  const variante = tatica?.variantes.find(({ id }) => id === item.variante.id);
  return tatica && variante ? { tatica, variante } : null;
}

/** A primeira do roteiro que ainda abre. */
export function acharPrimeiraTatica(roteiro: Roteiro, taticas: readonly Tatica[]): Achada | null {
  for (const item of roteiro) {
    const achada = item.tipo === "tatica" ? acharTaticaDoItem(item, taticas) : null;
    if (achada) return achada;
  }
  return null;
}

/** O nome vale o de hoje; o guardado só serve para dizer o que sumiu. */
export function nomearItem(item: Item, achada: Achada | null): { nome: string; variante?: string } {
  if (item.tipo === "atividade") return { nome: item.nome };
  return achada
    ? { nome: achada.tatica.nome, variante: achada.variante.nome }
    : { nome: item.tatica.nome, variante: item.variante.nome };
}

function idLivre(roteiro: Roteiro): string {
  let numero = roteiro.length + 1;
  while (roteiro.some(({ id }) => id === `item-${numero}`)) numero++;
  return `item-${numero}`;
}
