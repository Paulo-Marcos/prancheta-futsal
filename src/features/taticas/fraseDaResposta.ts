import type { Resposta } from "@/dominio/jogada/treinarPosicao";
import { metros } from "@/dominio/quadra/lugar";

export function fraseDaResposta({ acertou, ficaParado, distanciaEmMetros }: Resposta): string {
  if (ficaParado) return acertou ? "Certo, você fica parado" : "Era para ficar parado";
  const distancia = `a ${metros(distanciaEmMetros)} do combinado`;
  return acertou ? `Certo, ${distancia}` : comMaiuscula(distancia);
}

/** O que dizer depois do último passo: aponta o que rever, se houver. */
export function conselhoDoResultado(respostas: readonly boolean[]): string {
  const erros = respostas.flatMap((acertou, i) => (acertou ? [] : [i + 1]));
  if (erros.length === 0) return "Você sabe a sua parte.";
  if (erros.length === 1) return `Toque no passo ${erros[0]} para rever.`;
  if (erros.length > 3) return "Toque num passo para rever.";
  return `Toque nos passos ${erros.slice(0, -1).join(", ")} e ${erros.at(-1)} para rever.`;
}

function comMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
