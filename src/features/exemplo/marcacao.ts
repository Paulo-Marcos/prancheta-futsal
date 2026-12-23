import type { Tatica } from "@/dominio/tatica/tatica";
import { desenho, passo, type Inicio } from "./montar";

/** Losango nosso contra o 3-1 deles, com a bola no meio. */
const LOSANGO: Inicio = {
  P: [10, 26.4],
  D: [14, 31.6],
  E: [6, 31.6],
  F: [10, 34.6],
  G: [10, 38.7],
  X1: [10, 23.4],
  X2: [17.6, 27],
  X3: [2.4, 27],
  X4: [10.8, 31.8],
};

const bolaNaAla = passo(
  "A bola vai para a ala. D aperta, P cobre e E fecha o meio.",
  {
    D: [16.9, 29.2],
    P: [12.8, 28.6],
    E: [9, 32.9],
    F: [13, 33],
    G: [10.8, 38.7],
    X4: [12.6, 30.6],
  },
  "X2",
);

export const marcacao: Tatica = {
  id: "marcacao-meia-quadra",
  nome: "Marcação meia quadra",
  tipo: "Marcação",
  capa: { passo: 1, canto: [6.4, 21.6] },
  variantes: [
    {
      id: "bola-de-ala-a-ala",
      nome: "Bola de ala a ala",
      quandoUsar: "Use quando eles rodam a bola por fora e não acham o pivô.",
      desenho: desenho(
        LOSANGO,
        "X1",
        [
          bolaNaAla,
          passo(
            "A bola volta ao meio. P sai para apertar e os outros voltam.",
            {
              P: [10.6, 25.6],
              D: [13.8, 31.4],
              E: [6, 31.2],
              F: [10, 34.6],
              G: [10, 38.7],
              X4: [10.8, 31.8],
            },
            "X1",
          ),
          passo(
            "Do outro lado é igual: E aperta, P cobre e D fecha o meio.",
            {
              E: [3.2, 29.2],
              P: [7.2, 28.4],
              D: [10.8, 32.9],
              F: [6.9, 33.5],
              G: [9.2, 38.7],
              X4: [7.6, 30.6],
            },
            "X3",
          ),
          passo(
            "P fecha a volta e F, o pivô. Só sobra o passe longo.",
            {
              P: [7.8, 24.2],
              F: [5.4, 30.6],
              X1: [10.4, 22.8],
              X2: [16.8, 27.6],
              X4: [8.4, 32.4],
            },
            "X3",
          ),
          passo("O passe cruza a quadra. D chega antes e rouba a bola.", { D: [12.6, 27.4] }, "D"),
        ],
        "defesa",
      ),
    },
    {
      id: "bola-no-pivo-deles",
      nome: "Bola no pivô deles",
      quandoUsar: "Use quando o pivô deles recebe na ala, de costas para o gol.",
      desenho: desenho(
        LOSANGO,
        "X1",
        [
          bolaNaAla,
          passo(
            "A bola entra no pivô. F encosta e E vai ao segundo pau.",
            {
              F: [15.8, 36.2],
              E: [9, 36.5],
              P: [11.8, 31.6],
              G: [11.4, 38.7],
              X4: [17.6, 34.6],
              X3: [3.4, 31],
            },
            "X4",
          ),
          passo(
            "D volta e dobra com F. E não larga o segundo pau.",
            { D: [18.5, 32.2], X1: [11.4, 25.6], X3: [5, 33.4] },
            "X4",
          ),
          passo(
            "Sem saída, o pivô devolve. P corta o passe e rouba a bola.",
            { P: [14.2, 29.8] },
            "P",
          ),
        ],
        "defesa",
      ),
    },
  ],
};
