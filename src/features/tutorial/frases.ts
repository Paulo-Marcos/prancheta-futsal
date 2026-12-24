import type { Resposta } from "@/dominio/jogada/treinarPosicao";

export const INICIO_DE_ASSISTIR = {
  titulo: "Antes de começar",
  texto: "Amarelo é você, azul é a sua equipe e X é o adversário.",
};
export const PERGUNTA = "Toque na quadra, no lugar que você viu.";

/** O que cada resposta ensina. O selo, acima, já diz se acertou e a distância. */
const LICOES = {
  perto: "Até 2 m de distância conta como certo.",
  longe: "O círculo tracejado é o lugar combinado. Veja de novo o caminho até ele.",
  devia: "Neste passo você sai do lugar: vá até o círculo tracejado.",
  parado: "Nem todo passo é de correr. Guardar o lugar também conta.",
  saiu: "Neste passo você guarda o lugar. Quando for assim, toque em Fico parado.",
} as const;
export const LICOES_DO_TREINO = Object.values(LICOES);

export function explicarResposta({ acertou, ficaParado }: Resposta, semToque: boolean): string {
  if (ficaParado) return acertou ? LICOES.parado : LICOES.saiu;
  if (acertou) return LICOES.perto;
  return semToque ? LICOES.devia : LICOES.longe;
}
