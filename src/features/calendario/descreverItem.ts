import type { Tatica } from "@/dominio/tatica/tatica";
import { acharTaticaDoItem, nomearItem, type Achada } from "@/dominio/treino/roteiro";
import type { Item } from "@/dominio/treino/treino";

export type ItemDescrito = {
  id: string;
  item: Item;
  nome: string;
  /** Embaixo do nome: a variante, "Atividade" ou que a tática sumiu. */
  apoio: string;
  achada: Achada | null;
  indisponivel: boolean;
};

export function descreverItem(item: Item, taticas: readonly Tatica[]): ItemDescrito {
  const achada = item.tipo === "tatica" ? acharTaticaDoItem(item, taticas) : null;
  const { nome, variante } = nomearItem(item, achada);
  const indisponivel = item.tipo === "tatica" && achada === null;
  return {
    id: item.id,
    item,
    nome,
    apoio:
      variante === undefined ? "Atividade" : indisponivel ? `Indisponível · ${variante}` : variante,
    achada,
    indisponivel,
  };
}
