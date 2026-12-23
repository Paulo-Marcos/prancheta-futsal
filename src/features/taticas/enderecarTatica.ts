import type { Href } from "expo-router";

/**
 * A variante aberta e o treino de onde a pessoa veio. Vão no endereço também na ida e na volta da
 * edição, senão a seta da tática deixa de levar ao treino.
 */
export type Origem = { variante?: string; treino?: string };
/** O que a tela de Detalhes já mostra aberto. */
export type Abrir = { abrir?: "videos" };

export function enderecarTatica(
  id: string,
  { variante, treino, abrir }: Origem & Abrir = {},
  tela: "" | "/editar" | "/detalhes" = "",
): Href {
  const dados = Object.entries({ variante, treino, abrir })
    .filter(([, valor]) => valor)
    .map(([nome, valor]) => `${nome}=${encodeURIComponent(valor!)}`);
  return `/tatica/${id}${tela}${dados.length > 0 ? `?${dados.join("&")}` : ""}` as Href;
}
