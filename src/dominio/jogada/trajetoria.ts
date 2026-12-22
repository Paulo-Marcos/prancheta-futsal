import { distancia, misturar, type Parte, type Ponto } from "../quadra/medidas";
import { ehChute } from "./bolaSolta";
import { ehAdversario, parteDe, type Desenho, type Peca } from "./jogada";
import {
  mesmaBola,
  movimentosDe,
  pontoDaBola,
  quadroApos,
  quadroDurante,
  suavizar,
  ultimoDono,
  type Quadro,
} from "./quadro";

/** Notação de prancheta: corrida contínua, condução ondulada, bola tracejada. */
export type TipoDeTrajetoria = "corrida" | "conducao" | "passe" | "chute";

export type Trajetoria = {
  tipo: TipoDeTrajetoria;
  peca: Peca | "bola";
  pontos: Ponto[];
};

export const AMOSTRAS_POR_PASSO = 24;

/** Rastro do passo `numero`: o que cada seta deve contar. */
export function trajetoriasDoPasso(desenho: Desenho, numero: number): Trajetoria[] {
  const passo = desenho.passos[numero - 1];
  if (!passo) return [];
  const antes = quadroApos(desenho, numero - 1);
  const depois = quadroApos(desenho, numero);
  const trajetorias: Trajetoria[] = movimentosDe(passo.movimentos).map(([peca]) => ({
    tipo: antes.bola === peca && depois.bola === peca ? "conducao" : "corrida",
    peca,
    pontos: caminhoDaPeca(desenho, numero, peca),
  }));
  if (!mesmaBola(antes.bola, depois.bola)) {
    const parte = parteDe(desenho);
    trajetorias.push({
      tipo: ehChute(depois.bola) && !bolaDoAdversario(desenho, numero) ? "chute" : "passe",
      peca: "bola",
      pontos: [pontoDaBola(antes, parte), chegadaDaBola(depois, parte)],
    });
  }
  return trajetorias;
}

/** No passo dado, a bola sai de um adversário, mesmo que já estivesse solta. */
export function bolaDoAdversario(desenho: Desenho, numero: number): boolean {
  const dono = ultimoDono(desenho, numero - 1);
  return dono !== null && ehAdversario(dono);
}

/** O passe aponta para quem recebe: a bola fica ao lado do pé e a peça taparia a ponta da seta. */
function chegadaDaBola(quadro: Quadro, parte: Parte): Ponto {
  const recebedor = typeof quadro.bola === "string" ? quadro.pecas[quadro.bola] : undefined;
  return recebedor ?? pontoDaBola(quadro, parte);
}

/** Pontos igualmente espaçados no tempo linear, para traçar a curva. */
function caminhoDaPeca(desenho: Desenho, numero: number, peca: Peca): Ponto[] {
  return Array.from({ length: AMOSTRAS_POR_PASSO + 1 }, (_, i) => {
    const ponto = quadroDurante(desenho, numero, i / AMOSTRAS_POR_PASSO).pecas[peca];
    if (!ponto) throw new Error(`${peca} não está em quadra.`);
    return ponto;
  });
}

export type Animacao = { instantes: number[]; x: number[]; y: number[] };

/**
 * Posições já suavizadas ao longo do passo. A tela só interpola entre elas,
 * então o cálculo da jogada não roda a cada quadro da animação.
 */
export function animacaoDoPasso(desenho: Desenho, numero: number, peca: Peca | "bola"): Animacao {
  const instantes = Array.from(
    { length: AMOSTRAS_POR_PASSO + 1 },
    (_, i) => i / AMOSTRAS_POR_PASSO,
  );
  const pontos = instantes.map((t) => {
    const quadro = quadroDurante(desenho, numero, suavizar(t));
    const ponto = peca === "bola" ? quadro.bola : quadro.pecas[peca];
    if (!ponto) throw new Error(`${peca} não está em quadra.`);
    return ponto;
  });
  return { instantes, x: pontos.map((p) => p[0]), y: pontos.map((p) => p[1]) };
}

/**
 * A jogada toda numa linha do tempo só: a amostra `n * AMOSTRAS_POR_PASSO` é o fim do passo `n`.
 * Assim a tela troca de passo sem recalcular nem piscar.
 */
export function animacaoDaJogada(desenho: Desenho, peca: Peca | "bola"): Pick<Animacao, "x" | "y"> {
  const { pecas, bola } = desenho.inicio;
  const inicio = peca === "bola" ? pontoDaBola({ pecas, bola }, parteDe(desenho)) : pecas[peca];
  if (!inicio) throw new Error(`${peca} não está em quadra.`);
  const passos = desenho.passos.map((_, i) => animacaoDoPasso(desenho, i + 1, peca));
  return {
    x: [inicio[0], ...passos.flatMap((passo) => passo.x.slice(1))],
    y: [inicio[1], ...passos.flatMap((passo) => passo.y.slice(1))],
  };
}

/** Encurta as pontas para a seta nascer e morrer na borda da peça. */
export function aparar(pontos: Ponto[], noInicio: number, noFim: number): Ponto[] {
  const total = comprimento(pontos);
  if (total <= noInicio + noFim) return [];
  return trecho(pontos, noInicio, total - noFim);
}

/** Distância em que a onda cresce na saída e some na chegada, para a seta apontar certo. */
const TRANSICAO_DA_ONDA = 0.7;

/** Senoide sobre o caminho todo, com as pontas suaves e no lugar. */
export function ondular(pontos: Ponto[], amplitude: number, onda: number): Ponto[] {
  const total = comprimento(pontos);
  const ondas = Math.max(2, Math.round(total / onda));
  const amostras = ondas * 14;
  const meio = Array.from({ length: amostras - 1 }, (_, i): Ponto => {
    const fracao = (i + 1) / amostras;
    const s = fracao * total;
    const [x, y] = pontoEm(pontos, s);
    const [dx, dy] = direcaoEm(pontos, s, 0.5);
    const suavidade = Math.min(1, s / TRANSICAO_DA_ONDA, (total - s) / TRANSICAO_DA_ONDA);
    const desvio = Math.sin(fracao * ondas * 2 * Math.PI) * amplitude * suavidade;
    return [x - dy * desvio, y + dx * desvio];
  });
  return [pontoEm(pontos, 0), ...meio, pontoEm(pontos, total)];
}

/** Direção unitária na chegada, para girar a ponta da seta. */
export function direcaoFinal(pontos: Ponto[]): Ponto {
  return direcaoEm(pontos, comprimento(pontos));
}

export function comprimento(pontos: Ponto[]): number {
  let soma = 0;
  for (let i = 1; i < pontos.length; i++) soma += distancia(pontos[i - 1]!, pontos[i]!);
  return soma;
}

function pontoEm(pontos: Ponto[], alvo: number): Ponto {
  let andado = 0;
  for (let i = 1; i < pontos.length; i++) {
    const a = pontos[i - 1]!;
    const b = pontos[i]!;
    const lado = distancia(a, b);
    if (lado > 0 && andado + lado >= alvo) return misturar(a, b, (alvo - andado) / lado);
    andado += lado;
  }
  return pontos[pontos.length - 1]!;
}

function direcaoEm(pontos: Ponto[], alvo: number, passo = 0.15): Ponto {
  const a = pontoEm(pontos, Math.max(0, alvo - passo));
  const b = pontoEm(pontos, Math.min(comprimento(pontos), alvo + passo));
  const tamanho = distancia(a, b) || 1;
  return [(b[0] - a[0]) / tamanho, (b[1] - a[1]) / tamanho];
}

function trecho(pontos: Ponto[], de: number, ate: number): Ponto[] {
  const dentro: Ponto[] = [pontoEm(pontos, de)];
  let andado = 0;
  for (let i = 1; i < pontos.length; i++) {
    andado += distancia(pontos[i - 1]!, pontos[i]!);
    if (andado > de && andado < ate) dentro.push(pontos[i]!);
  }
  dentro.push(pontoEm(pontos, ate));
  return dentro;
}
