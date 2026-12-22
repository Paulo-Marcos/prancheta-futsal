import { distancia, type Ponto } from "../quadra/medidas";
import type { Desenho, Posicao } from "./jogada";
import { quadroApos } from "./quadro";

/** Dois metros: perto o bastante para receber a bola sem mudar a corrida. */
export const TOLERANCIA_EM_METROS = 2;
/** Menos do que isto não é corrida: é a peça assentando no lugar. */
export const PARADO_EM_METROS = 0.1;

export type Resposta = {
  acertou: boolean;
  ficaParado: boolean;
  distanciaEmMetros: number;
};

/** Compara o toque do atleta com o destino da posição dele no próximo passo. */
export function conferirToque(
  desenho: Desenho,
  passosFeitos: number,
  posicao: Posicao,
  toque: Ponto,
): Resposta {
  const atual = quadroApos(desenho, passosFeitos).pecas[posicao];
  const destino = quadroApos(desenho, passosFeitos + 1).pecas[posicao];
  if (!atual || !destino) throw new Error(`A posição ${posicao} não está nesta jogada.`);
  const distanciaEmMetros = distancia(toque, destino);
  return {
    acertou: distanciaEmMetros <= TOLERANCIA_EM_METROS,
    ficaParado: distancia(atual, destino) < PARADO_EM_METROS,
    distanciaEmMetros,
  };
}
