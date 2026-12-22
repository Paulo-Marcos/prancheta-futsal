import { distancia, QUADRA, type Ponto } from "../quadra/medidas";
import { ehAdversario, type Desenho, type Peca } from "./jogada";
import { pontoDaBola, quadroApos, quadroDurante } from "./quadro";
import { AMOSTRAS_POR_PASSO } from "./trajetoria";

/** Reinício em que a regra diz onde a bola fica e a que distância o adversário espera. */
export type Cobranca = "escanteio" | "lateral";

const DISTANCIA_DO_ADVERSARIO = 5;
const RAIO_DO_ARCO = 0.25;
/** Um centímetro: arredondamento da conta e grossura da linha não são infração. */
const FOLGA = 0.01;

type Instante = ReturnType<typeof quadroDurante>;
type Regra = {
  /** De onde se contam os 5 m, e quanto da medida o próprio arco já ocupa. */
  marco: (bola: Ponto) => Ponto;
  raio: number;
  noLugar: (bola: Ponto) => boolean;
  ondeFica: string;
  referencia: string;
};

const REGRAS: Record<Cobranca, Regra> = {
  escanteio: {
    marco: cantoMaisPerto,
    raio: RAIO_DO_ARCO,
    noLugar: (bola) =>
      dentroDaQuadra(bola) && distancia(bola, cantoMaisPerto(bola)) <= RAIO_DO_ARCO + FOLGA,
    ondeFica: "no arco do canto",
    referencia: "do arco do escanteio",
  },
  lateral: {
    marco: (bola) => bola,
    raio: 0,
    noLugar: ([x]) => Math.min(Math.abs(x), Math.abs(x - QUADRA.largura)) <= FOLGA,
    ondeFica: "sobre a linha",
    referencia: "da bola do lateral",
  },
};

/**
 * Confere a cobrança contra a regra do jogo, da posição inicial até a bola sair, inclusive no meio
 * das corridas. Devolve os problemas em linguagem de quem usa; lista vazia é cobrança válida.
 */
export function problemasDaCobranca(desenho: Desenho, cobranca: Cobranca): string[] {
  const { bola: cobrador, pecas } = desenho.inicio;
  if (typeof cobrador !== "string" || ehAdversario(cobrador)) {
    return ["A cobrança começa com a bola em quem cobra."];
  }
  const { marco, raio, noLugar, ondeFica, referencia } = REGRAS[cobranca];
  const espera = instantesAntesDaCobranca(desenho);
  const minimo = DISTANCIA_DO_ADVERSARIO + raio - FOLGA;
  const outras = (Object.keys(pecas) as Peca[]).filter((peca) => peca !== cobrador);

  const bolaForaDoLugar = espera.some(({ bola }) => !noLugar(bola));
  const fora = outras.filter((peca) => espera.some((agora) => !dentroDaQuadra(agora.pecas[peca]!)));
  const perto = outras
    .filter(ehAdversario)
    .filter((peca) =>
      espera.some((agora) => distancia(agora.pecas[peca]!, marco(agora.bola)) < minimo),
    );
  return [
    ...(bolaForaDoLugar ? [`A bola do ${cobranca} fica ${ondeFica} até sair.`] : []),
    ...fora.map((peca) => `${peca} espera a cobrança fora da quadra.`),
    ...perto.map((peca) => `${peca} fica a menos de ${DISTANCIA_DO_ADVERSARIO} m ${referencia}.`),
    ...bloqueiosEmMovimento(desenho).map((peca) => `${peca} se move depois de armar o bloqueio.`),
  ];
}

/** Passos inteiros em que a bola ainda não saiu do cobrador. */
function passosAntesDaCobranca({ inicio, passos }: Desenho): number {
  const saida = passos.findIndex((passo) => passo.bola !== inicio.bola);
  return saida === -1 ? passos.length : saida;
}

function instantesAntesDaCobranca(desenho: Desenho): Instante[] {
  const inicio = quadroApos(desenho, 0);
  const espera: Instante[] = [{ ...inicio, bola: pontoDaBola(inicio) }];
  for (let numero = 1; numero <= passosAntesDaCobranca(desenho); numero++) {
    for (let i = 1; i <= AMOSTRAS_POR_PASSO; i++) {
      espera.push(quadroDurante(desenho, numero, i / AMOSTRAS_POR_PASSO));
    }
  }
  return espera;
}

/** Quem bloqueia corre até o lugar e para. Andar contra o marcador depois disso é falta. */
function bloqueiosEmMovimento(desenho: Desenho): Peca[] {
  const espera = desenho.passos.slice(0, passosAntesDaCobranca(desenho));
  const emMovimento = espera.flatMap(({ bloqueio }, i) => {
    const seMoveu = bloqueio && espera.slice(i + 1).some((passo) => passo.movimentos[bloqueio]);
    return seMoveu ? [bloqueio] : [];
  });
  return [...new Set(emMovimento)];
}

function cantoMaisPerto([x]: Ponto): Ponto {
  return [x < QUADRA.largura / 2 ? 0 : QUADRA.largura, 0];
}

function dentroDaQuadra([x, y]: Ponto): boolean {
  return x >= -FOLGA && x <= QUADRA.largura + FOLGA && y >= -FOLGA;
}
