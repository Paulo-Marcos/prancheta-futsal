import { distancia, QUADRA, type Ponto } from "./medidas";

/** "1,6 m", como se fala: vírgula e no máximo uma casa. */
export function metros(valor: number): string {
  return `${Number(valor.toFixed(1)).toString().replace(".", ",")} m`;
}

/** Onde fica um ponto, para quem não vê a quadra. Conta a partir do gol daquela metade. */
export function descreverLugar([x, y]: Ponto): string {
  const { comprimento, meioCampo } = QUADRA;
  const naDefesa = y > meioCampo;
  const { area, gol, linha } = naDefesa ? NOSSO_LADO : LADO_DELES;
  const altura = naDefesa ? comprimento - y : y;
  const onde = distancia([x, altura], pontoDoGol(x)) <= QUADRA.raioDaArea ? "Na" : "Fora da";
  return `${onde} ${area}, ${ladoDoGol(x, gol)}, a ${metros(altura)} ${linha}`;
}

const LADO_DELES = { area: "área", gol: "gol", linha: "da linha de fundo" };
const NOSSO_LADO = { area: "nossa área", gol: "nosso gol", linha: "da nossa linha de fundo" };

/** O ponto do gol mais perto, visto da linha de fundo. */
function pontoDoGol(x: number): Ponto {
  const { esquerda, direita } = QUADRA.gol;
  return [Math.min(Math.max(x, esquerda), direita), 0];
}

function ladoDoGol(x: number, gol: string): string {
  const { esquerda, direita } = QUADRA.gol;
  if (x < esquerda) return `${metros(esquerda - x)} à esquerda do ${gol}`;
  if (x > direita) return `${metros(x - direita)} à direita do ${gol}`;
  return `de frente para o ${gol}`;
}
