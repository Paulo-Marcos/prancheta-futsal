import type { Variante } from "../jogada/jogada";
import type { Tatica } from "./tatica";
import { limparLinha, limparTexto } from "./textos";

/**
 * A tática que chega de fora, sem o que mexe na tela. Nome que não se vê fica vazio, e quem recusa é
 * `lerTatica`. Orientação e quando usar são os campos de várias linhas no editor.
 */
export function limparTextos(tatica: Tatica): Tatica {
  const { nome, tipo, sistema, texto } = tatica;
  const [principal, ...outras] = tatica.variantes;
  return {
    ...tatica,
    nome: limparCampo(nome),
    tipo: limparCampo(tipo),
    ...(sistema !== undefined && { sistema: limparCampo(sistema) }),
    ...(texto !== undefined && { texto: limparTexto(texto) }),
    variantes: [limparVariante(principal), ...outras.map(limparVariante)],
  };
}

/**
 * A tática da pessoa, pronta para guardar ou mandar. Nada dela é recusado: o nome que não se vê vira
 * um que ela enxerga e troca.
 */
export function limparTatica(tatica: Tatica): Tatica {
  const limpa = limparTextos(tatica);
  const [principal, ...outras] = limpa.variantes;
  return {
    ...limpa,
    nome: limpa.nome || "Sem nome",
    tipo: limpa.tipo || "Sem tipo",
    variantes: [
      { ...principal, nome: principal.nome || "Principal" },
      ...outras.map((outra, i) => ({ ...outra, nome: outra.nome || `Variante ${i + 2}` })),
    ],
  };
}

function limparVariante(variante: Variante): Variante {
  const { nome, quandoUsar, desenho } = variante;
  const passos = desenho.passos.map((passo) => ({ ...passo, texto: limparCampo(passo.texto) }));
  return {
    ...variante,
    nome: limparCampo(nome),
    quandoUsar: limparTexto(quandoUsar),
    desenho: { ...desenho, passos },
  };
}

/** Num campo sem nada a tirar, o espaço que a pessoa digitou fica como está. */
function limparCampo(texto: string): string {
  const igual = limparTexto(texto) === texto && !texto.includes("\n");
  return igual ? texto : limparLinha(texto);
}
