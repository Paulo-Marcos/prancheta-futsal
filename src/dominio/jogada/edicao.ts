import {
  dentroDaQuadra,
  distancia,
  misturar,
  prenderBolaNaQuadra,
  RECORTES,
  type Parte,
  type Ponto,
} from "../quadra/medidas";
import { parteDe, type Bola, type Desenho, type Passo, type Peca, type Posicao } from "./jogada";
import { mesmaBola, quadroApos, type Quadro } from "./quadro";
import { MAXIMO_DE_PASSOS } from "./validarDesenho";

/** Soltar a peça mais perto do que isto de onde ela saiu é desistir do movimento. */
const PARADA_EM_METROS = 0.3;
/** Alça mais perto do que isto da reta: a corrida volta a ser reta. */
const RETA_EM_METROS = 0.35;
/** Afastada da seta, a alça não tapa a ponta nem a peça. */
const FOLGA_DA_ALCA = 1.35;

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

/** Abre um passo em branco no fim. Ele só vale quando alguém se move ou a bola sai. */
export function abrirPasso(desenho: Desenho): Desenho {
  if (desenho.passos.length >= MAXIMO_DE_PASSOS) return desenho;
  const { bola } = quadroApos(desenho, desenho.passos.length);
  return { ...desenho, passos: [...desenho.passos, { texto: "", movimentos: {}, bola }] };
}

/**
 * Leva a peça até um ponto, no passo dado (zero é a posição inicial). Os outros passos guardam o
 * destino de cada um, não o deslocamento: por isso continuam chegando aonde chegavam.
 */
export function moverPeca(desenho: Desenho, numero: number, peca: Peca, ponto: Ponto): Desenho {
  const ate = dentroDaQuadra(ponto, parteDe(desenho));
  const atual = quadroApos(desenho, numero).pecas[peca];
  if (!atual || distancia(atual, ate) === 0) return desenho;
  if (numero === 0) {
    const { inicio } = desenho;
    return { ...desenho, inicio: { ...inicio, pecas: { ...inicio.pecas, [peca]: ate } } };
  }
  const origem = quadroApos(desenho, numero - 1).pecas[peca]!;
  const parada = distancia(origem, ate) < PARADA_EM_METROS;
  if (parada && !desenho.passos[numero - 1]?.movimentos[peca]) return desenho;
  return trocarPasso(desenho, numero, (passo) => {
    if (parada) return semMovimentoDe(passo, peca);
    const via = passo.movimentos[peca]?.via;
    const movimento = via ? { ate, via: acompanhar(via, atual, ate, parteDe(desenho)) } : { ate };
    return { ...passo, movimentos: { ...passo.movimentos, [peca]: movimento } };
  });
}

/** A curva acompanha metade do que o destino andou, e a corrida mantém a forma. */
function acompanhar(via: Ponto, de: Ponto, ate: Ponto, parte: Parte): Ponto {
  return dentroDaQuadra([via[0] + (ate[0] - de[0]) / 2, via[1] + (ate[1] - de[1]) / 2], parte);
}

/**
 * Entrega a bola a alguém ou a lança num ponto. Os passos seguintes em que ela não trocava de dono
 * acompanham: sem isso, mudar um passo antigo criaria um passe que ninguém pediu no próximo.
 */
export function passarBola(desenho: Desenho, numero: number, destino: Bola): Desenho {
  const bola =
    typeof destino === "string" ? destino : prenderBolaNaQuadra(destino, parteDe(desenho));
  const antiga = quadroApos(desenho, numero).bola;
  if (mesmaBola(antiga, bola)) return desenho;
  const troca = desenho.passos.findIndex(
    (passo, i) => i >= numero && !mesmaBola(passo.bola, antiga),
  );
  const ate = troca === -1 ? desenho.passos.length : troca;
  return {
    ...desenho,
    inicio: numero === 0 ? { ...desenho.inicio, bola } : desenho.inicio,
    passos: desenho.passos.map((passo, i) =>
      i >= numero - 1 && i < ate ? { ...passo, bola } : passo,
    ),
  };
}

/** Onde fica a alça da curva. Nula se a peça não corre neste passo. */
export function alcaDaCurva(desenho: Desenho, numero: number, peca: Peca): Ponto | null {
  const movimento = desenho.passos[numero - 1]?.movimentos[peca];
  const origem = quadroApos(desenho, numero - 1).pecas[peca];
  if (!movimento || !origem) return null;
  if (movimento.via) return movimento.via;
  const { ate } = movimento;
  const [x, y] = misturar(origem, ate, 0.5);
  const parte = parteDe(desenho);
  const folga = FOLGA_DA_ALCA * RECORTES[parte].escala;
  const tamanho = distancia(origem, ate) || 1;
  const dx = (-(ate[1] - origem[1]) / tamanho) * folga;
  const dy = ((ate[0] - origem[0]) / tamanho) * folga;
  const alca: Ponto = [x + dx, y + dy];
  // Rente à linha, a alça passa para o lado de dentro.
  if (distancia(dentroDaQuadra(alca, parte), alca) < 0.01) return alca;
  return dentroDaQuadra([x - dx, y - dy], parte);
}

export function curvar(desenho: Desenho, numero: number, peca: Peca, ponto: Ponto): Desenho {
  const via = dentroDaQuadra(ponto, parteDe(desenho));
  const origem = quadroApos(desenho, numero - 1).pecas[peca];
  const movimento = desenho.passos[numero - 1]?.movimentos[peca];
  if (!origem || !movimento) return desenho;
  const { ate } = movimento;
  const reta = distanciaDaReta(via, origem, ate) < RETA_EM_METROS;
  if (reta && !movimento.via) return desenho;
  return trocarPasso(desenho, numero, (passo) => ({
    ...passo,
    movimentos: { ...passo.movimentos, [peca]: reta ? { ate } : { ate, via } },
  }));
}

/** Um bloqueio por passo: ligar em outro atleta tira do anterior. */
export function alternarBloqueio(desenho: Desenho, numero: number, quem: Posicao): Desenho {
  return trocarPasso(desenho, numero, ({ bloqueio, ...passo }) =>
    bloqueio === quem ? passo : { ...passo, bloqueio: quem },
  );
}

export function escreverTexto(desenho: Desenho, numero: number, texto: string): Desenho {
  if (desenho.passos[numero - 1]?.texto === texto) return desenho;
  return trocarPasso(desenho, numero, (passo) => ({ ...passo, texto }));
}

export function apagarPasso(desenho: Desenho, numero: number): Desenho {
  return { ...desenho, passos: desenho.passos.filter((_, i) => i !== numero - 1) };
}

/** Vazio é o passo em que ninguém sai do lugar e a bola não troca de dono. Texto não conta. */
export function passoVazio(desenho: Desenho, numero: number): boolean {
  if (!desenho.passos[numero - 1]) return false;
  const antes = quadroApos(desenho, numero - 1);
  const depois = quadroApos(desenho, numero);
  const alguemAndou = (Object.keys(antes.pecas) as Peca[]).some(
    (peca) => distancia(antes.pecas[peca]!, depois.pecas[peca]!) > 0,
  );
  return !alguemAndou && mesmaBola(antes.bola, depois.bola);
}

/** Passo vazio em que a pessoa também não deixou texto nem bloqueio. */
export function passoEmBranco(desenho: Desenho, numero: number): boolean {
  const passo = desenho.passos[numero - 1];
  return passoVazio(desenho, numero) && passo!.texto.trim() === "" && !passo!.bloqueio;
}

/** O que vai para a gravação: passo vazio não conta história nenhuma. */
export function semPassosVazios(desenho: Desenho): Desenho {
  const passos = desenho.passos.filter((_, i) => !passoVazio(desenho, i + 1));
  return passos.length === desenho.passos.length ? desenho : { ...desenho, passos };
}

/** Quantos passos ficaram diferentes, para dizer o que se perde ao sair. */
export function contarPassosMudados(antes: Desenho, depois: Desenho): number {
  const total = Math.max(antes.passos.length, depois.passos.length);
  return Array.from({ length: total }, (_, i) => i).filter(
    (i) => JSON.stringify(antes.passos[i]) !== JSON.stringify(depois.passos[i]),
  ).length;
}

function trocarPasso(desenho: Desenho, numero: number, mudar: (passo: Passo) => Passo): Desenho {
  const passos = desenho.passos.map((passo, i) => (i === numero - 1 ? mudar(passo) : passo));
  return { ...desenho, passos };
}

export function semMovimentoDe(passo: Passo, ...pecas: Peca[]): Passo {
  const movimentos = { ...passo.movimentos };
  for (const peca of pecas) delete movimentos[peca];
  return { ...passo, movimentos };
}

function distanciaDaReta(ponto: Ponto, a: Ponto, b: Ponto): number {
  const tamanho = distancia(a, b);
  if (tamanho === 0) return distancia(ponto, a);
  const t = ((ponto[0] - a[0]) * (b[0] - a[0]) + (ponto[1] - a[1]) * (b[1] - a[1])) / tamanho ** 2;
  return distancia(ponto, misturar(a, b, Math.min(1, Math.max(0, t))));
}
