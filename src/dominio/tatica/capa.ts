import { parteDe, type Desenho } from "../jogada/jogada";
import { pontoDaBola, quadroApos } from "../jogada/quadro";
import { RECORTES, type Parte, type Ponto } from "../quadra/medidas";
import type { Tatica } from "./tatica";

/** Tamanho do recorte que vira miniatura, em metros. */
export const JANELA_DA_CAPA = { largura: 14, altura: 13.5 } as const;
/** O link conta as medidas a partir de 2 m antes da linha de fundo: nenhum canto passa daí. */
const ALCANCE = [-2, 42] as const;

/** Com as peças maiores o recorte cresce junto, e elas têm o mesmo tamanho em todo cartão. */
export function janelaDaCapa(parte: Parte): { largura: number; altura: number } {
  const { escala } = RECORTES[parte];
  return { largura: JANELA_DA_CAPA.largura * escala, altura: JANELA_DA_CAPA.altura * escala };
}

/** O canto mais perto do pedido em que o recorte não sai do desenho da quadra. */
function ajustarCanto([x, y]: Ponto, parte: Parte): Ponto {
  const { largura, altura } = janelaDaCapa(parte);
  const { vista, lados } = RECORTES[parte];
  const topo = Math.max(vista[0], ALCANCE[0]);
  const base = Math.min(vista[1], ALCANCE[1]);
  return [entre(x, lados[0], lados[1] - largura), entre(y, topo, base - altura)];
}

/** Escolhe a capa sozinha: o primeiro passo, em volta da bola. */
export function escolherCapa(desenho: Desenho): Tatica["capa"] {
  const passo = Math.min(1, desenho.passos.length);
  const parte = parteDe(desenho);
  const [x, y] = pontoDaBola(quadroApos(desenho, passo), parte);
  const { largura, altura } = janelaDaCapa(parte);
  return { passo, canto: ajustarCanto([x - largura / 2, y - altura / 2], parte) };
}

/** A de um passo que existe e que mostra a quadra. Quem confere é quem recebe a tática de fora. */
export function temCapaValida({ capa: { passo, canto }, variantes }: Tatica): boolean {
  const [{ desenho }] = variantes;
  const [x, y] = ajustarCanto(canto, parteDe(desenho));
  return passo >= 0 && passo <= desenho.passos.length && x === canto[0] && y === canto[1];
}

function entre(valor: number, piso: number, teto: number): number {
  return Number(Math.min(Math.max(valor, piso), teto).toFixed(2));
}
