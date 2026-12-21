import type { Ponto } from "../quadra/medidas";
import { distancia } from "../quadra/medidas";
import type { Bola, Desenho, Passo, Peca } from "./jogada";
import { quadroApos, type Quadro } from "./quadro";
import { MAXIMO_DE_PASSOS } from "./validarDesenho";

/**
 * Grava como passo a diferença entre o fim da jogada e o quadro que o técnico
 * montou arrastando as peças. Só quem se mexeu entra no passo.
 */
export function gravarPasso(desenho: Desenho, montado: Quadro, texto: string): Desenho {
  if (desenho.passos.length >= MAXIMO_DE_PASSOS) {
    throw new Error(`A jogada já tem ${MAXIMO_DE_PASSOS} passos, que é o limite.`);
  }
  const antes = quadroApos(desenho, desenho.passos.length);
  const movimentos: Passo["movimentos"] = {};
  for (const [peca, ate] of Object.entries(montado.pecas) as [Peca, Ponto][]) {
    const origem = antes.pecas[peca];
    if (origem && distancia(origem, ate) > 0) movimentos[peca] = { ate };
  }
  const nadaMudou = Object.keys(movimentos).length === 0 && mesmaBola(antes.bola, montado.bola);
  if (nadaMudou) throw new Error("Mova uma peça ou passe a bola antes de gravar o passo.");
  return { ...desenho, passos: [...desenho.passos, { texto, movimentos, bola: montado.bola }] };
}

export function desfazerPasso(desenho: Desenho): Desenho {
  return { ...desenho, passos: desenho.passos.slice(0, -1) };
}

/** Nova variante: repete a jogada até o passo em que a defesa reage. */
export function derivarAte(desenho: Desenho, passos: number): Desenho {
  return { ...desenho, passos: desenho.passos.slice(0, passos) };
}

function mesmaBola(a: Bola, b: Bola): boolean {
  if (typeof a === "string" || typeof b === "string") return a === b;
  return distancia(a, b) === 0;
}
