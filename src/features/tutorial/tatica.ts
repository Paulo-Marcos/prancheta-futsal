import type { Desenho } from "@/dominio/jogada/jogada";
import type { Tatica } from "@/dominio/tatica/tatica";

/**
 * A do tutorial, que não é de ninguém: não entra na lista, na busca nem em treino. No primeiro passo todas
 * as posições correm mais do que os 2 m que Treinar perdoa.
 */
const DESENHO: Desenho = {
  versao: 1,
  inicio: {
    pecas: {
      F: [10, 17.5],
      D: [16.5, 14],
      E: [3.5, 14],
      P: [10, 5.5],
      X1: [10, 12.2],
      X2: [13.6, 8.4],
      GA: [10, 0.8],
    },
    bola: "F",
  },
  passos: [
    {
      texto: "A linha amarela é o seu caminho. As brancas são da equipe.",
      movimentos: {
        F: { ate: [13, 15.4] },
        D: { ate: [17.2, 7] },
        E: { ate: [6.6, 10.4] },
        P: { ate: [5.2, 4.4] },
        X1: { ate: [11.6, 12] },
      },
      bola: "F",
    },
    {
      texto: "Linha tracejada é passe. A bola foi de F para D.",
      movimentos: { X2: { ate: [14, 6.4] } },
      bola: "D",
    },
    {
      texto: "Linha grossa é chute. D finaliza.",
      movimentos: { E: { ate: [8.4, 6.4] }, GA: { ate: [9.3, 1.1] } },
      bola: [10.6, -0.6],
    },
  ],
};

export const TATICA_DO_TUTORIAL: Tatica = {
  id: "tutorial",
  nome: "Como usar",
  tipo: "Rotação",
  capa: { passo: 1, canto: [3, 6] },
  variantes: [{ id: "variante-1", nome: "Principal", quandoUsar: "", desenho: DESENHO }],
};

/** Em que posição cada um começa, sem o primeiro passo: é o que a pessoa vai montar. */
export const INICIO: Desenho = { ...DESENHO, passos: [] };

/** Só a equipe, para a pessoa se achar pela posição. */
export const EQUIPE: Desenho = {
  ...INICIO,
  inicio: {
    pecas: {
      F: DESENHO.inicio.pecas.F,
      D: DESENHO.inicio.pecas.D,
      E: DESENHO.inicio.pecas.E,
      P: DESENHO.inicio.pecas.P,
    },
    bola: "F",
  },
};
