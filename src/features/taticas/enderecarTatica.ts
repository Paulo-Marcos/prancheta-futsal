import type { Href } from "expo-router";

/**
 * A variante aberta e o treino de onde a pessoa veio. Vão no endereço também na ida e na volta da
 * edição, senão a seta da tática deixa de levar ao treino.
 */
export type Origem = { variante?: string; treino?: string };

export function enderecarTatica(
  id: string,
  { variante, treino }: Origem = {},
  tela: "" | "/editar" | "/detalhes" = "",
): Href {
  const dados = Object.entries({ variante, treino })
    .filter(([, valor]) => valor)
    .map(([nome, valor]) => `${nome}=${encodeURIComponent(valor!)}`);
  return `/tatica/${id}${tela}${dados.length > 0 ? `?${dados.join("&")}` : ""}` as Href;
}
