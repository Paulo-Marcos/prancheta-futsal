import type { Tatica } from "@/dominio/tatica/tatica";
import { desenho, passo, type Inicio } from "./montar";

/** Eles atacam na nossa quadra: dois já passaram da bola e dois ficaram atrás dela. */
const ATAQUE_DELES: Inicio = {
  P: [8.7, 24.2],
  D: [17.6, 31],
  E: [3.6, 23.4],
  F: [8.2, 35],
  G: [10, 38.4],
  X1: [7.4, 31.8],
  X2: [16, 29],
  X3: [6, 18],
  X4: [11.8, 16.2],
  GA: [10, 1.4],
};

/** O passe é para X4, e P o corta no caminho. */
const roubada = passo(
  "Eles tocam para trás. P se antecipa e rouba a bola.",
  { P: [12.4, 21.2] },
  "P",
);

/** Do roubo ao passe ou ao chute, D e E não param. F sai de trás e fica como último. */
export const contraAtaque: Tatica = {
  id: "contra-ataque-3x2",
  nome: "Contra-ataque 3x2",
  tipo: "Contra-ataque",
  capa: { passo: 2, canto: [-0.5, 6] },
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
            "P conduz pelo meio, D e E abrem, F vem na cobertura.",
            {
              P: [10.4, 14.8],
              D: [18.6, 22.4],
              E: [2.7, 16.4],
              F: [
                [11.4, 32],
                [10.8, 28.8],
              ],
              X1: [7.6, 26.2],
              X2: [13.6, 23.2],
              X3: [7.4, 9.4],
              X4: [13.2, 7.2],
            },
            "P",
          ),
          passo(
            "Um marcador sai em P. D e E correm, e D fica livre.",
            {
              D: [18.2, 17.65],
              E: [2.8, 11.65],
              F: [10.7, 24.05],
              X1: [7.5, 23.2],
              X2: [13, 20.4],
              X3: [8.4, 8.6],
              X4: [10.6, 11.6],
            },
            "P",
          ),
          passo(
            "P passa para D, que chega livre na ponta.",
            {
              D: [17.2, 10.8],
              E: [3, 6.9],
              F: [10.6, 19.3],
              X1: [7.4, 19.4],
              X2: [13, 16.2],
              X3: [8.8, 8],
              X4: [13, 9],
              GA: [11.4, 1.6],
            },
            "D",
          ),
          passo(
            "D cruza rasteiro e E chega no segundo pau.",
            { E: [7.4, 5], X3: [9.9, 7.8], GA: [10.8, 1.2] },
            "E",
          ),
          passo(
            "E finaliza. D entra para o rebote.",
            {
              D: [
                [16.6, 6.6],
                [13.4, 5],
              ],
            },
            [9.2, -0.6],
          ),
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
            "P conduz pelo meio. A marcação recua e abre para as pontas.",
            {
              P: [10.2, 12.8],
              D: [18.4, 19.4],
              E: [2.6, 14.2],
              F: [
                [12, 32],
                [11, 28],
              ],
              X1: [7.6, 25.2],
              X2: [13.2, 22],
              X3: [4.8, 9.2],
              X4: [15, 9],
            },
            "P",
          ),
          passo(
            "Ninguém sai na bola: P acelera até perto da área.",
            {
              P: [10, 7.4],
              D: [17.4, 12.8],
              E: [2.8, 8.8],
              F: [10.6, 22],
              X1: [7.4, 19.4],
              X2: [13.2, 16],
              X3: [5.6, 8.2],
              X4: [14.4, 8.2],
              GA: [9.4, 1.8],
            },
            "P",
          ),
          passo(
            "P finaliza. D e E entram para o rebote.",
            {
              D: [
                [18.4, 6],
                [14.4, 4.6],
              ],
              E: [
                [1.6, 4.8],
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
