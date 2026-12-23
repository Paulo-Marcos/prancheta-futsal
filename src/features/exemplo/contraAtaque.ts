import type { Tatica } from "@/dominio/tatica/tatica";
import { desenho, passo, type Inicio, type Rota } from "./montar";

/** Eles atacam na nossa quadra: dois já passaram da bola e dois ficaram atrás dela. */
const ATAQUE_DELES: Inicio = {
  P: [7.4, 24.4],
  D: [15.4, 28.4],
  E: [3.6, 23.4],
  F: [8.2, 35],
  G: [10, 38.4],
  X1: [7.4, 31.8],
  X2: [14.2, 25.4],
  X3: [4.8, 18.6],
  X4: [11.4, 16.4],
  GA: [10, 1.4],
};

const roubada = passo(
  "Eles tocam para trás. P se antecipa e rouba a bola.",
  { P: [10.6, 21.4] },
  "P",
);

/** D abre por fora de quem perdeu a bola. F sai de trás e fica como último. */
const ABRIR = {
  P: [10, 13.4],
  D: [
    [18.8, 24],
    [17.8, 18.6],
  ],
  E: [2.6, 14],
  F: [
    [12, 32],
    [11, 28],
  ],
  X1: [7.6, 25.2],
  X2: [13.2, 19.4],
} satisfies Record<string, Rota>;

export const contraAtaque: Tatica = {
  id: "contra-ataque-3x2",
  nome: "Contra-ataque 3x2",
  tipo: "Contra-ataque",
  capa: { passo: 2, canto: [-0.5, 8.6] },
  variantes: [
    {
      id: "passe-na-ponta",
      nome: "Passe na ponta",
      quandoUsar: "Use quando um marcador sai em quem conduz a bola.",
      desenho: desenho(
        ATAQUE_DELES,
        "X2",
        [
          roubada,
          passo(
            "P conduz pelo meio, D e E abrem, F fica na cobertura.",
            { ...ABRIR, X3: [6.6, 10], X4: [11, 10.4] },
            "P",
          ),
          passo(
            "O marcador saiu em P. A bola vai para D, livre na ponta.",
            {
              D: [16.6, 10.2],
              E: [3.4, 9.4],
              F: [10.6, 22],
              X1: [7.4, 19.4],
              X2: [13.6, 15],
              X3: [8.4, 7],
              X4: [13, 9],
              GA: [11.4, 1.6],
            },
            "D",
          ),
          passo(
            "D cruza rasteiro e E chega no segundo pau.",
            { E: [7.2, 5.2], X3: [10.2, 8.2], GA: [10.8, 1.2] },
            "E",
          ),
          passo("E finaliza.", {}, [9.2, -0.6]),
        ],
        "inteira",
      ),
    },
    {
      id: "conduz-e-finaliza",
      nome: "Conduz e finaliza",
      quandoUsar: "Use quando a marcação recua e fecha o passe para as pontas.",
      desenho: desenho(
        ATAQUE_DELES,
        "X2",
        [
          roubada,
          passo(
            "P conduz pelo meio. A marcação recua e fecha D e E.",
            { ...ABRIR, X3: [6.8, 9.4], X4: [13.2, 9.4] },
            "P",
          ),
          passo(
            "Ninguém sai na bola: P acelera até perto da área.",
            {
              P: [10, 7.6],
              D: [17, 11.6],
              E: [3, 8.6],
              F: [10.6, 22],
              X1: [7.4, 19.4],
              X2: [13, 14.6],
              X3: [6.2, 8],
              X4: [13.8, 8],
              GA: [9.4, 1.8],
            },
            "P",
          ),
          passo(
            "P finaliza. D e E entram para o rebote.",
            {
              D: [
                [17, 5.8],
                [14, 4.4],
              ],
              E: [
                [3, 5.2],
                [6.4, 4.4],
              ],
            },
            [11.1, -0.6],
          ),
        ],
        "inteira",
      ),
    },
  ],
};
