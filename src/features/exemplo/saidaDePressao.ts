import type { Tatica } from "@/dominio/tatica/tatica";
import { desenho, passo, type Inicio } from "./montar";

/** A bola é de G, na nossa área, e cada um deles marca o seu, todos fora da área. */
const PRESSAO: Inicio = {
  G: [10, 38.4],
  F: [10, 32.2],
  D: [17, 30.6],
  E: [3, 30.6],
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
      quandoUsar: "Use quando a marcação é individual e segue quem corre.",
      desenho: desenho(
        PRESSAO,
        "G",
        [
          passo(
            "E corta por dentro e atrai um. F corre para a ala vazia.",
            {
              E: [
                [7.4, 29.4],
                [8.4, 22.8],
              ],
              F: [3.6, 33.4],
              X3: [6.4, 19.6],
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
              E: [9.8, 23.2],
              X1: [6.2, 24.2],
              X2: [14.6, 21.6],
              X3: [6.4, 21.2],
            },
            "F",
          ),
          passo(
            "P abre na linha e recebe nas costas da pressão.",
            { P: [3.4, 16.8], X4: [5.8, 13.2] },
            "P",
          ),
          passo(
            "E recebe de frente para o gol. A pressão ficou para trás.",
            {
              E: [10.4, 15.6],
              D: [16.6, 16.2],
              X1: [6, 20.8],
              X2: [14.4, 14.6],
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
      quandoUsar: "Use quando todos eles sobem e P fica contra um marcador só.",
      desenho: desenho(
        PRESSAO,
        "G",
        [
          passo(
            "Eles sobem e tapam os passes curtos. Sobra espaço atrás.",
            {
              D: [17.6, 32.8],
              E: [2.2, 32.6],
              F: [
                [7.6, 31.6],
                [7.6, 28],
              ],
              X1: [12, 32],
              X2: [14.6, 32.2],
              X3: [5.2, 32.4],
            },
            "G",
          ),
          passo(
            "G lança em P. D e E sobem para apoiar, F fica na cobertura.",
            {
              P: [7.4, 19.4],
              D: [16, 22.4],
              E: [2.6, 23.6],
              X1: [13.2, 28.4],
              X2: [15.6, 27],
              X3: [5, 27.6],
              X4: [7.6, 16.2],
            },
            "P",
          ),
          passo(
            "P protege e passa para D, que chega de frente para o gol.",
            {
              D: [13.8, 17.4],
              F: [10.4, 23.6],
              E: [2.8, 16.4],
              X1: [13.4, 23.4],
              X2: [15.8, 25.2],
              X3: [5.2, 21.4],
              X4: [10.4, 13.8],
            },
            "D",
          ),
          passo(
            "D conduz com P e E ao lado. A pressão ficou para trás.",
            {
              D: [13, 10.4],
              E: [4.4, 9],
              P: [8, 13],
              F: [10.4, 19],
              X4: [11.8, 7.2],
              X1: [12, 17],
              X2: [15.6, 16.6],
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
