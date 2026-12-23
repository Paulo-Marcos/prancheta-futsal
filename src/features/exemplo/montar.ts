import type { Bola, Movimento, Passo, Peca, Posicao } from "@/dominio/jogada/jogada";
import { lerDesenho } from "@/dominio/jogada/validarDesenho";
import type { Parte, Ponto } from "@/dominio/quadra/medidas";

/** Destino, ou [curva, destino] quando a corrida não é reta. */
export type Rota = Ponto | readonly [via: Ponto, ate: Ponto];
export type Inicio = Partial<Record<Peca, Ponto>>;

export function passo(
  texto: string,
  rotas: Partial<Record<Peca, Rota>>,
  bola: Bola,
  bloqueio?: Posicao,
): Passo {
  const movimentos: Passo["movimentos"] = {};
  for (const [peca, rota] of Object.entries(rotas) as [Peca, Rota][]) {
    movimentos[peca] = movimentoDe(rota);
  }
  return { texto, movimentos, bola, ...(bloqueio && { bloqueio }) };
}

function movimentoDe(rota: Rota): Movimento {
  return ehCurva(rota) ? { via: rota[0], ate: rota[1] } : { ate: rota };
}

function ehCurva(rota: Rota): rota is readonly [Ponto, Ponto] {
  return Array.isArray(rota[0]);
}

/** Sem a parte é o ataque, e o desenho não a diz, como em todo desenho de antes de haver escolha. */
export function desenho(pecas: Inicio, bola: Bola, passos: Passo[], parte?: Parte) {
  return lerDesenho({ versao: 1, ...(parte && { parte }), inicio: { pecas, bola }, passos });
}
