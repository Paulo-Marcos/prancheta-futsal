import type { Resposta } from "@/dominio/jogada/treinarPosicao";

export function fraseDaResposta({ acertou, ficaParado, distanciaEmMetros }: Resposta): string {
  if (ficaParado) return acertou ? "Certo, você fica parado" : "Longe, aqui você fica parado";
  const metros = distanciaEmMetros.toFixed(1).replace(".", ",");
  return `${acertou ? "Certo" : "Longe"}, a ${metros} m do combinado`;
}
