import { FORMACOES } from "@/dominio/jogada/formacoes";
import { copiarTatica, criarTatica } from "@/dominio/tatica/criar";
import { ehTipo } from "@/dominio/tatica/lerTatica";
import type { Tatica } from "@/dominio/tatica/tatica";
import { limparLinha } from "@/dominio/tatica/textos";

/** O que chega pelo endereço de `/criar/quadra`. Escrito à mão, um dado pode vir repetido. */
export type Pedido = Partial<Record<"nome" | "tipo" | "formacao" | "copiar", string | string[]>>;

/** Monta a tática pedida, ou devolve nulo quando falta algo e é preciso voltar a Criar. */
export function comecarTatica(id: string, pedido: Pedido, prontas: readonly Tatica[]) {
  const [nomePedido, tipo, formacaoPedida, copiar] = [
    pedido.nome,
    pedido.tipo,
    pedido.formacao,
    pedido.copiar,
  ].map(primeiro);
  const nome = limparLinha(nomePedido ?? "").slice(0, 60);
  if (copiar !== undefined) {
    const original = prontas.find((pronta) => pronta.id === copiar);
    return original ? copiarTatica(original, { id, nome }) : null;
  }
  const formacao = FORMACOES.find((esta) => esta === formacaoPedida);
  return nome && ehTipo(tipo) && formacao ? criarTatica({ id, nome, tipo, formacao }) : null;
}

function primeiro(valor: string | string[] | undefined): string | undefined {
  return typeof valor === "string" ? valor : valor?.[0];
}
