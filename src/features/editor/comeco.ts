import { FORMACOES } from "@/dominio/jogada/formacoes";
import { copiarTatica, criarTatica } from "@/dominio/tatica/criar";
import { ehTipo } from "@/dominio/tatica/lerTatica";
import type { Tatica } from "@/dominio/tatica/tatica";

/** O que chega pelo endereço de `/criar/quadra`. Pode ter sido escrito à mão. */
export type Pedido = { nome?: string; tipo?: string; formacao?: string; copiar?: string };

/** Monta a tática pedida, ou devolve nulo quando falta algo e é preciso voltar a Criar. */
export function comecarTatica(id: string, pedido: Pedido, prontas: readonly Tatica[]) {
  const nome = (pedido.nome ?? "").trim().slice(0, 60);
  if (pedido.copiar !== undefined) {
    const original = prontas.find((pronta) => pronta.id === pedido.copiar);
    return original ? copiarTatica(original, { id, nome }) : null;
  }
  const { tipo } = pedido;
  const formacao = FORMACOES.find((esta) => esta === pedido.formacao);
  return nome && ehTipo(tipo) && formacao ? criarTatica({ id, nome, tipo, formacao }) : null;
}
