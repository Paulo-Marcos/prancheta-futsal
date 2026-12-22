import { distancia, misturar, RECORTES, type Parte, type Ponto } from "../quadra/medidas";
import { parteDe, type Bola, type Desenho, type Movimento, type Peca } from "./jogada";

/** Onde cada peça está num instante da jogada. */
export type Quadro = {
  pecas: Partial<Record<Peca, Ponto>>;
  bola: Bola;
};

/** A bola aparece ao lado do pé de quem a conduz, não em cima da peça. Cresce com ela. */
const FOLGA_DA_BOLA: Ponto = [0.8, -0.7];

/** Posições depois de concluídos os primeiros `passos` passos. */
export function quadroApos(desenho: Desenho, passos: number): Quadro {
  const pecas = { ...desenho.inicio.pecas };
  let bola = desenho.inicio.bola;
  for (const passo of desenho.passos.slice(0, passos)) {
    for (const [peca, movimento] of movimentosDe(passo.movimentos)) {
      pecas[peca] = movimento.ate;
    }
    bola = passo.bola;
  }
  return { pecas, bola };
}

/** Quem tocou na bola por último até o passo dado. Nula se ela começou solta e ninguém a pegou. */
export function ultimoDono(desenho: Desenho, passos: number): Peca | null {
  const bolas = [desenho.inicio.bola, ...desenho.passos.slice(0, passos).map(({ bola }) => bola)];
  return bolas.filter((bola): bola is Peca => typeof bola === "string").at(-1) ?? null;
}

/** Bola solta volta da gravação como outro par de números: vale o lugar, não a referência. */
export function mesmaBola(a: Bola, b: Bola): boolean {
  if (typeof a === "string" || typeof b === "string") return a === b;
  return distancia(a, b) === 0;
}

export function movimentosDe(movimentos: Partial<Record<Peca, Movimento>>): [Peca, Movimento][] {
  return Object.entries(movimentos) as [Peca, Movimento][];
}

export function pontoDaBola(quadro: Quadro, parte: Parte = "ataque"): Ponto {
  if (typeof quadro.bola !== "string") return quadro.bola;
  const dono = quadro.pecas[quadro.bola];
  if (!dono) throw new Error(`A bola está com ${quadro.bola}, que não está em quadra.`);
  const { escala } = RECORTES[parte];
  return [dono[0] + FOLGA_DA_BOLA[0] * escala, dono[1] + FOLGA_DA_BOLA[1] * escala];
}

function aoLongoDa(origem: Ponto, { via, ate }: Movimento, t: number): Ponto {
  if (!via) return misturar(origem, ate, t);
  return misturar(misturar(origem, via, t), misturar(via, ate, t), t);
}

/** Acelera na saída e freia na chegada, como uma corrida. */
export function suavizar(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
}

/**
 * Quadro no meio do passo `numero` (1 é o primeiro), com `t` de 0 a 1.
 * A bola segue quem conduz; se troca de dono, viaja em linha reta.
 */
export function quadroDurante(
  desenho: Desenho,
  numero: number,
  t: number,
): { pecas: Quadro["pecas"]; bola: Ponto } {
  const antes = quadroApos(desenho, numero - 1);
  const depois = quadroApos(desenho, numero);
  const parte = parteDe(desenho);
  const passo = desenho.passos[numero - 1];
  if (!passo) return { pecas: depois.pecas, bola: pontoDaBola(depois, parte) };

  const pecas = { ...antes.pecas };
  for (const [peca, movimento] of movimentosDe(passo.movimentos)) {
    const origem = antes.pecas[peca];
    if (origem) pecas[peca] = aoLongoDa(origem, movimento, t);
  }
  const conduzida = typeof antes.bola === "string" && antes.bola === depois.bola;
  const bola = conduzida
    ? pontoDaBola({ pecas, bola: antes.bola }, parte)
    : misturar(pontoDaBola(antes, parte), pontoDaBola(depois, parte), t);
  return { pecas, bola };
}
