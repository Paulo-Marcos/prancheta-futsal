import { distancia } from "../quadra/medidas";
import { ehChute } from "./bolaSolta";
import type { Bola, Desenho, Posicao } from "./jogada";
import { quadroApos } from "./quadro";
import { PARADO_EM_METROS } from "./treinarPosicao";

/** O que a posição faz no passo `numero`, em poucas palavras. Nulo se ela não está em quadra. */
export function descreverAcao(desenho: Desenho, numero: number, posicao: Posicao): string | null {
  const passo = desenho.passos[numero - 1];
  const antes = quadroApos(desenho, numero - 1);
  const depois = quadroApos(desenho, numero);
  const [origem, destino] = [antes.pecas[posicao], depois.pecas[posicao]];
  if (!passo || !origem || !destino) return null;

  const tinhaABola = antes.bola === posicao;
  const temABola = depois.bola === posicao;
  const andou = distancia(origem, destino) >= PARADO_EM_METROS;
  const conduz = tinhaABola && temABola && andou;
  const verbos = [
    tinhaABola && !temABola && largarABola(depois.bola),
    conduz && "conduz",
    andou && !conduz && "corre",
    !tinhaABola && temABola && "recebe",
    passo.bloqueio === posicao && "bloqueia",
  ].filter((verbo) => verbo !== false);

  // Com três, correr é o que menos falta faz: a seta já mostra.
  const curtos = verbos.length > 2 ? verbos.filter((verbo) => verbo !== "corre") : verbos;
  return `Você ${curtos.join(" e ") || "fica parado"}`;
}

function largarABola(destino: Bola): string {
  if (ehChute(destino)) return "finaliza";
  return typeof destino === "string" ? "passa" : "toca no espaço";
}
