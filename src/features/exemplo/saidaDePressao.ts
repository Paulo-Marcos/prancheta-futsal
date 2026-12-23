import type { Tatica } from "@/dominio/tatica/tatica";
import { desenho, passo, type Inicio } from "./montar";

/** A bola é de G, na nossa área, e cada um deles marca o seu, todos fora da área. */
const PRESSAO: Inicio = {
  G: [10, 38.4],
  F: [10, 32.2],
  D: [17.6, 30.8],
  E: [2.4, 30.8],
  P: [10, 19.5],
  X1: [10.6, 29.2],
  X2: [16.2, 27.8],
  X3: [3.8, 27.8],
  X4: [10, 16.4],
  GA: [10, 1.4],
};

export const saidaDePressao: Tatica = {
  id: "saida-com-o-goleiro",
  nome: "Saída com o goleiro",
  tipo: "Saída de pressão",
  sistema: "3-1",
  capa: { passo: 1, canto: [-1.7, 20.6] },
  variantes: [
    {
      id: "saida-curta",
      nome: "Saída curta",
      quandoUsar: "Use quando o marcador da ala vai atrás de quem corta.",
      desenho: desenho(
        PRESSAO,
        "G",
        [
          passo(
            "E corta por dentro e atrai um. F corre para a ala vazia.",
            {
              E: [
                [7.4, 29.4],
                [9.2, 22.6],
              ],
              F: [3.6, 33.4],
              X3: [7, 20.2],
              X1: [8.6, 29.8],
            },
            "G",
          ),
          passo(
            "G passa para F. No nosso campo, não devolva a bola a G.",
            { X1: [6.4, 30.4] },
            "F",
          ),
          passo(
            "F conduz pela linha e atrai dois. D sobe do outro lado.",
            {
              F: [3.2, 26.6],
              D: [17, 24],
              X1: [6.2, 25.4],
              X2: [14.6, 21.6],
              X3: [6.4, 22.4],
            },
            "F",
          ),
          passo(
            "P abre na linha e recebe nas costas deles. D e E sobem.",
            { P: [3.4, 16.8], D: [16.8, 19.3], E: [10.4, 18], X2: [14.2, 19.6], X4: [5.8, 13.2] },
            "P",
          ),
          passo(
            "E recebe de frente e D sobe. A pressão ficou para trás.",
            {
              E: [11.4, 13.4],
              D: [16.6, 14.6],
              X1: [6, 21.6],
              X2: [14, 16.9],
              X3: [8, 19],
            },
            "E",
          ),
        ],
        "inteira",
      ),
    },
    {
      id: "bola-longa-no-pivo",
      nome: "Bola longa no pivô",
      quandoUsar: "Use quando três sobem e P fica contra um marcador só.",
      desenho: desenho(
        PRESSAO,
        "G",
        [
          passo(
            "F sobe, mas eles tapam os três passes curtos.",
            {
              F: [
                [5.6, 29.2],
                [8.4, 27.2],
              ],
              X1: [9.2, 29.8],
              X2: [
                [14.6, 29.8],
                [14.9, 32.9],
              ],
              X3: [
                [5, 29.4],
                [5, 32.2],
              ],
            },
            "G",
          ),
          passo(
            "G lança pelo alto em P. D e E sobem, F fica na cobertura.",
            {
              D: [16.6, 22.4],
              E: [2.6, 23.6],
              X2: [15.6, 27],
              X3: [5.2, 28],
            },
            "P",
          ),
          passo(
            "P protege e passa para D, que chega de frente para o gol.",
            {
              D: [16, 17.4],
              F: [8.6, 22.4],
              E: [2.8, 16.4],
              X1: [11.8, 24.6],
              X2: [16.4, 24.8],
              X3: [5.2, 22],
              X4: [13, 13],
            },
            "D",
          ),
          passo(
            "D conduz com P e E ao lado. A pressão ficou para trás.",
            {
              D: [14, 10.4],
              E: [4.4, 9],
              P: [8.4, 13],
              F: [10, 17.8],
              X4: [12.6, 7.2],
              X1: [12.8, 18.4],
              X2: [16.2, 17],
              X3: [5.2, 15.4],
              GA: [10.6, 1.4],
            },
            "D",
          ),
        ],
        "inteira",
      ),
    },
  ],
};
