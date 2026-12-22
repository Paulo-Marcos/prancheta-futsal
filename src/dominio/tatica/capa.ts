import type { Desenho } from "../jogada/jogada";
import { pontoDaBola, quadroApos } from "../jogada/quadro";
import type { Tatica } from "./tatica";

/** Tamanho do recorte que vira miniatura, em metros. */
export const JANELA_DA_CAPA = { largura: 14, altura: 13.5 } as const;
/** Até onde o recorte pode ir sem mostrar o que fica fora do desenho da quadra. */
const LIMITES = { esquerda: -1.2, topo: -2, direita: 21.2, base: 21.6 };

/** Escolhe a capa sozinha: o primeiro passo, em volta da bola. */
export function escolherCapa(desenho: Desenho): Tatica["capa"] {
  const passo = Math.min(1, desenho.passos.length);
  const [x, y] = pontoDaBola(quadroApos(desenho, passo));
  const { largura, altura } = JANELA_DA_CAPA;
  return {
    passo,
    canto: [
      entre(x - largura / 2, LIMITES.esquerda, LIMITES.direita - largura),
      entre(y - altura / 2, LIMITES.topo, LIMITES.base - altura),
    ],
  };
}

/** A de um passo que existe e que mostra a quadra. Quem confere é quem recebe a tática de fora. */
export function temCapaValida({ capa: { passo, canto }, variantes }: Tatica): boolean {
  const [x, y] = canto;
  return (
    passo >= 0 &&
    passo <= variantes[0].desenho.passos.length &&
    x === entre(x, LIMITES.esquerda, LIMITES.direita - JANELA_DA_CAPA.largura) &&
    y === entre(y, LIMITES.topo, LIMITES.base - JANELA_DA_CAPA.altura)
  );
}

function entre(valor: number, piso: number, teto: number): number {
  return Number(Math.min(Math.max(valor, piso), teto).toFixed(2));
}
