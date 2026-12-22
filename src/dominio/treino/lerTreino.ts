import { ehDia } from "./dia";
import { ehHora } from "./hora";
import { VERSAO_DO_TREINO, type Treino } from "./treino";

/** Lê um treino de fora ou falha dizendo por quê. */
export function lerTreino(valor: unknown): Treino {
  if (!ehObjeto(valor)) throw new Error("O treino não é um objeto.");
  const { versao, id, foco, dia, comeca, termina, local, objetivo, cancelado, roteiro } = valor;
  if (versao !== VERSAO_DO_TREINO) throw new Error(`Versão de treino desconhecida: ${versao}.`);
  if (!temTexto(id) || !temTexto(foco) || !temTexto(local)) {
    throw new Error("O treino precisa de id, foco e local.");
  }
  if (!ehDia(dia)) throw new Error("O dia do treino não existe.");
  if (!ehHora(comeca) || !ehHora(termina) || comeca === termina) {
    throw new Error("O treino precisa de começo e fim diferentes.");
  }
  if (objetivo !== undefined && typeof objetivo !== "string") {
    throw new Error("O objetivo é um texto.");
  }
  if (cancelado !== undefined && cancelado !== true) {
    throw new Error("Cancelado só aparece quando é verdade.");
  }
  if (!Array.isArray(roteiro)) throw new Error("Falta o roteiro.");
  for (const item of roteiro) conferirItem(item);
  if (new Set(roteiro.map(({ id: doItem }) => doItem)).size < roteiro.length) {
    throw new Error("Dois itens do roteiro têm o mesmo id.");
  }
  return valor as Treino;
}

/** Feito por um app mais novo: este não sabe ler, mas ele não está estragado. */
export function ehTreinoDeVersaoFutura(valor: unknown): boolean {
  return ehObjeto(valor) && Number(valor.versao) > VERSAO_DO_TREINO;
}

function conferirItem(valor: unknown): void {
  if (!ehObjeto(valor) || !temTexto(valor.id)) throw new Error("O item do roteiro precisa de id.");
  const { minutos, tipo, tatica, variante, nome } = valor;
  if (!Number.isInteger(minutos) || (minutos as number) <= 0) {
    throw new Error("Os minutos de um item são um número inteiro maior que zero.");
  }
  const ehDeTatica =
    tipo === "tatica" && ehReferencia(tatica) && ehReferencia(variante) && nome === undefined;
  const ehAtividade =
    tipo === "atividade" && temTexto(nome) && tatica === undefined && variante === undefined;
  if (!ehDeTatica && !ehAtividade) {
    throw new Error("O item é uma tática com variante ou uma atividade, nunca os dois.");
  }
}

function ehReferencia(valor: unknown): boolean {
  return ehObjeto(valor) && temTexto(valor.id) && temTexto(valor.nome);
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function temTexto(valor: unknown): valor is string {
  return typeof valor === "string" && valor.trim() !== "";
}
