import { limparLinha, limparTexto } from "../tatica/textos";
import type { Dia } from "./dia";
import { minutosEntre, somarMinutosAHora, type Hora } from "./hora";

export const VERSAO_DO_TREINO = 1;

/** O id aponta; o nome é o de quando entrou no roteiro, para dizer o que falta se ela sumir. */
export type Referencia = { id: string; nome: string };

export type ItemDeTatica = {
  id: string;
  tipo: "tatica";
  minutos: number;
  tatica: Referencia;
  variante: Referencia;
};
export type ItemDeAtividade = { id: string; tipo: "atividade"; minutos: number; nome: string };
/** Uma tática com a variante, ou uma atividade. Nunca as duas coisas. */
export type Item = ItemDeTatica | ItemDeAtividade;

export type Treino = {
  versao: typeof VERSAO_DO_TREINO;
  id: string;
  foco: string;
  /** O dia em que começa, mesmo quando termina depois da meia-noite. */
  dia: Dia;
  comeca: Hora;
  /** Antes de `comeca`, é do dia seguinte. */
  termina: Hora;
  local: string;
  objetivo?: string;
  /** Presente só quando foi cancelado. O treino continua no calendário. */
  cancelado?: true;
  /** Na ordem em que acontece. */
  roteiro: readonly Item[];
};

/** Um rascunho: ainda falta dizer o foco e o local. */
export function criarTreino({ id, dia }: Pick<Treino, "id" | "dia">): Treino {
  return {
    versao: VERSAO_DO_TREINO,
    id,
    foco: "",
    dia,
    comeca: "20:00",
    termina: "21:30",
    local: "",
    roteiro: [],
  };
}

export const duracaoDe = ({ comeca, termina }: Treino): number => minutosEntre(comeca, termina);

export const terminaNoDiaSeguinte = ({ comeca, termina }: Treino): boolean => termina < comeca;

/** O fim anda junto, para o treino continuar com a mesma duração. */
export function mudarComeco(treino: Treino, comeca: Hora): Treino {
  return { ...treino, comeca, termina: somarMinutosAHora(comeca, duracaoDe(treino)) };
}

/** A cópia é outro treino, marcado: mudar um não mexe no outro. */
export function copiarTreino(
  { cancelado: _, ...original }: Treino,
  { id, dia }: Pick<Treino, "id" | "dia">,
): Treino {
  return { ...original, id, dia };
}

export const cancelarTreino = (treino: Treino): Treino => ({ ...treino, cancelado: true });

export function reativarTreino({ cancelado: _, ...treino }: Treino): Treino {
  return treino;
}

/** Editar não cancela nem reativa: isso fica como está no guardado, que outra aba pode ter mudado. */
export const manterCancelamento = (editado: Treino, guardado: Treino): Treino =>
  guardado.cancelado ? cancelarTreino(editado) : reativarTreino(editado);

/**
 * Pronto para guardar: sem o que não se vê nem o que mexe na tela, inclusive nos nomes que vieram das
 * táticas, e sem o objetivo em branco, que não é objetivo.
 */
export function arrematarTreino(treino: Treino): Treino {
  return {
    ...treino,
    foco: limparLinha(treino.foco),
    local: limparLinha(treino.local),
    objetivo: limparTexto(treino.objetivo ?? "").trim() || undefined,
    roteiro: treino.roteiro.map(arrematarItem),
  };
}

/** O nome de uma tática antiga pode não ter nada para ver. Por isso o treino não deixa de ser guardado. */
function arrematarItem(item: Item): Item {
  if (item.tipo === "atividade") return { ...item, nome: limparLinha(item.nome) };
  const { tatica, variante } = item;
  return {
    ...item,
    tatica: { ...tatica, nome: limparLinha(tatica.nome) || "Sem nome" },
    variante: { ...variante, nome: limparLinha(variante.nome) || "Sem nome" },
  };
}

/** Se o que vai ser gravado é diferente do que já está. */
export function mudouTreino(antes: Treino, depois: Treino): boolean {
  return JSON.stringify(arrematarTreino(antes)) !== JSON.stringify(arrematarTreino(depois));
}

export type Falta = { foco: string | null; local: string | null; termina: string | null };

/** O que impede de gravar, campo por campo, já dizendo como resolver. */
export function acharFaltas(treino: Treino): Falta {
  return {
    foco: limparLinha(treino.foco) ? null : "Diga o foco do treino.",
    local: limparLinha(treino.local) ? null : "Diga onde vai ser.",
    termina: duracaoDe(treino) > 0 ? null : "Escolha um fim diferente do começo.",
  };
}

export const estaCompleto = (treino: Treino): boolean =>
  Object.values(acharFaltas(treino)).every((falta) => falta === null);
