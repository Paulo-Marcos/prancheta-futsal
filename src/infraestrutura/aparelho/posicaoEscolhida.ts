import { ehPosicao, type Posicao } from "@/dominio/jogada/jogada";
import { guardar, ler } from "./memoria";

const CHAVE = "prancheta:posicao";

/** Posição guardada neste aparelho, ou nulo se a pessoa nunca escolheu. */
export async function lerPosicaoEscolhida(): Promise<Posicao | null> {
  const guardada = await ler(CHAVE);
  return guardada && ehPosicao(guardada) ? guardada : null;
}

export async function guardarPosicaoEscolhida(posicao: Posicao): Promise<void> {
  await guardar(CHAVE, posicao);
}
