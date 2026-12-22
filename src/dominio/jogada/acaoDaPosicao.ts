import { distancia, type Ponto } from "../quadra/medidas";
import { ehChute } from "./bolaSolta";
import { ehAdversario, type Bola, type Desenho, type Posicao } from "./jogada";
import { quadroApos, type Quadro } from "./quadro";
import { bolaDoAdversario } from "./trajetoria";
import { PARADO_EM_METROS } from "./treinarPosicao";

/** Chegar até esta distância de quem tem a bola é marcar de perto. */
const PERTO_DA_BOLA = 3;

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
    andou && !conduz && (aperta(depois, origem, destino) ? "aperta" : "corre"),
    !tinhaABola && temABola && (bolaDoAdversario(desenho, numero) ? "rouba a bola" : "recebe"),
    passo.bloqueio === posicao && "bloqueia",
  ].filter((verbo) => verbo !== false);

  // Dois bastam. Com três, a corrida é o que menos falta faz: a seta já mostra.
  const curtos =
    verbos.length > 2 ? verbos.filter((verbo) => verbo !== "corre" && verbo !== "aperta") : verbos;
  return `Você ${curtos.join(" e ") || "fica parado"}`;
}

function largarABola(destino: Bola): string {
  if (ehChute(destino)) return "finaliza";
  if (typeof destino !== "string") return "toca no espaço";
  return ehAdversario(destino) ? "perde a bola" : "passa";
}

/** A bola fica com um adversário, e a corrida termina mais perto dele do que começou. */
function aperta({ pecas, bola }: Quadro, origem: Ponto, destino: Ponto): boolean {
  const alvo = typeof bola === "string" && ehAdversario(bola) ? pecas[bola] : undefined;
  if (!alvo) return false;
  const chegada = distancia(destino, alvo);
  return chegada <= PERTO_DA_BOLA && chegada < distancia(origem, alvo);
}
