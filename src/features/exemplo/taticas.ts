import { lerDesenho } from "@/dominio/jogada/validarDesenho";
import type { Bola, Movimento, Passo, Peca, Posicao } from "@/dominio/jogada/jogada";
import type { Ponto } from "@/dominio/quadra/medidas";
import type { Tatica } from "@/dominio/tatica/tatica";

// Exemplos aceitos pelo dono do projeto; as regras que seguem estão em docs/catalogo.md.

/** Destino, ou [curva, destino] quando a corrida não é reta. */
type Rota = Ponto | readonly [via: Ponto, ate: Ponto];
type Inicio = Partial<Record<Peca, Ponto>>;

const GA: Ponto = [10, 0.8];

const ESCANTEIO: Inicio = {
  D: [19.1, 0.8],
  P: [9, 7],
  E: [5, 10],
  F: [12, 13],
  X1: [15.2, 2.5],
  X2: [6.2, 8],
  X3: [10, 5.4],
  X4: [12, 9],
  GA: [11, 0.6],
};

const LATERAL: Inicio = {
  D: [19.2, 12.7],
  P: [11.5, 9.5],
  E: [13.4, 16.2],
  F: [7.6, 14.6],
  X1: [15.8, 8.6],
  X2: [13.2, 13.2],
  X3: [11, 7.4],
  X4: [8, 11],
  GA,
};

const TRES_UM: Inicio = {
  F: [10, 17.5],
  D: [16.5, 14],
  E: [3.5, 14],
  P: [10, 5.5],
  X1: [10, 12.4],
  X2: [14.3, 10.6],
  X3: [5.7, 10.6],
  X4: [10, 7.4],
  GA,
};

const DIAGONAL: Inicio = {
  F: [10, 17],
  D: [16.8, 13.6],
  E: [3.2, 13.6],
  P: [16.2, 4.6],
  X1: [10.6, 11.6],
  X2: [14.4, 10.8],
  X3: [5.4, 10.4],
  X4: [14.2, 5.2],
  GA,
};

const bloqueioNoEscanteio = passo(
  "P chega antes da cobrança e fica parado na frente do marcador de E.",
  { P: [6, 6.1], X2: [6.3, 8.7] },
  "D",
  "P",
);

const ARRANCADA_DE_E: Rota = [
  [2.4, 5.4],
  [6.4, 3.4],
];

const bloqueioNoLateral = passo(
  "P chega antes da cobrança e fica parado no caminho do marcador de E.",
  { P: [15.4, 11.8], X3: [12.4, 8.6] },
  "D",
  "P",
);
const corridaPelaLinha = passo(
  "E sai do bloqueio e corre pela linha.",
  {
    E: [
      [18.2, 15.4],
      [17.2, 8.6],
    ],
    X2: [13.4, 13.6],
    X1: [15.2, 7.2],
  },
  "D",
  "P",
);

/** Abre para dentro e volta à linha: assim a corrida e a cobrança chegam por lados diferentes. */
const ENTRADA_DE_E: Rota = [
  [16.6, 6.6],
  [17.4, 4.6],
];

const inicioDoOito = passo(
  "F passa para D e começa a correr por trás dele.",
  { F: [14, 17.6], X1: [11.4, 12.3], X2: [15, 11.6] },
  "D",
);

const escanteio: Tatica = {
  id: "escanteio-com-bloqueio",
  nome: "Escanteio com bloqueio",
  tipo: "Bola parada",
  capa: { passo: 2, canto: [-1, -1.9] },
  variantes: [
    {
      id: "segundo-pau",
      nome: "Segundo pau",
      quandoUsar: "Use quando o marcador fica preso no bloqueio.",
      desenho: desenho(ESCANTEIO, "D", [
        bloqueioNoEscanteio,
        passo(
          "E arranca rente ao bloqueio, rumo ao segundo pau.",
          {
            E: ARRANCADA_DE_E,
            X2: [6.2, 8.7],
          },
          "D",
          "P",
        ),
        passo("D cobra rasteiro na altura do segundo pau.", { GA: [10, 0.8], X3: [8.7, 4.3] }, "E"),
        passo("E finaliza de primeira.", {}, [9.2, -0.6]),
      ]),
    },
    {
      id: "bola-para-tras",
      nome: "Bola para trás",
      quandoUsar: "Use quando o marcador larga o bloqueio e fecha o segundo pau.",
      desenho: desenho(ESCANTEIO, "D", [
        bloqueioNoEscanteio,
        passo(
          "E arranca igual. O marcador vai junto e fecha o segundo pau.",
          {
            E: ARRANCADA_DE_E,
            X2: [
              [9.2, 7.8],
              [8.1, 2.3],
            ],
            X4: [10.6, 7],
          },
          "D",
        ),
        passo(
          "D toca para trás e F chega de frente para o gol.",
          { F: [12.6, 8.4], GA: [10.2, 0.9] },
          "F",
        ),
        passo("F finaliza.", {}, [11.1, -0.6]),
      ]),
    },
  ],
};

const lateral: Tatica = {
  id: "lateral-com-paralela",
  nome: "Lateral com paralela",
  tipo: "Bola parada",
  capa: { passo: 2, canto: [7.2, 3.9] },
  variantes: [
    {
      id: "finaliza",
      nome: "Finaliza",
      quandoUsar: "Use quando E domina na frente do marcador e tem caminho para o gol.",
      desenho: desenho(LATERAL, "D", [
        bloqueioNoLateral,
        corridaPelaLinha,
        passo(
          "D cobra no espaço, à frente de E. Nunca no pé.",
          { E: ENTRADA_DE_E, X1: [14.8, 7], GA: [11, 1.2] },
          "E",
        ),
        passo(
          "E entra em direção ao gol.",
          { E: [13.6, 4.6], X1: [13.4, 6.9], GA: [12.1, 0.7] },
          "E",
        ),
        passo("E finaliza cruzado.", {}, [9, -0.5]),
      ]),
    },
    {
      id: "devolve-para-tras",
      nome: "Devolve para trás",
      quandoUsar: "Use quando o goleiro sai e fecha o ângulo de E.",
      desenho: desenho(LATERAL, "D", [
        bloqueioNoLateral,
        corridaPelaLinha,
        passo(
          "D cobra no espaço. O goleiro sai em E.",
          { E: ENTRADA_DE_E, X1: [14.8, 7], GA: [13, 2.4] },
          "E",
        ),
        passo(
          "E devolve para F, que chega de frente.",
          {
            F: [
              [5.6, 9.6],
              [9.2, 6],
            ],
            X4: [9.4, 9.4],
          },
          "F",
        ),
        passo("F finaliza com o gol aberto.", { GA: [11.4, 1] }, [9, -0.6]),
      ]),
    },
  ],
};

const oito: Tatica = {
  id: "oito-por-tras",
  nome: "Oito por trás",
  tipo: "Rotação",
  sistema: "3-1",
  capa: { passo: 2, canto: [4.5, 7.6] },
  variantes: [
    {
      id: "bola-no-pivo",
      nome: "Bola no pivô",
      quandoUsar: "Use para girar até abrir o passe no pivô.",
      desenho: desenho(TRES_UM, "F", [
        inicioDoOito,
        passo(
          "D conduz para o centro. F ocupa a ala que ele deixou.",
          {
            D: [10.5, 15.2],
            F: [
              [16.5, 19.4],
              [17, 14.6],
            ],
            X1: [10.4, 12.4],
            X2: [14.6, 11],
          },
          "D",
        ),
        passo(
          "D passa para E e corre por trás dele.",
          { D: [6.4, 17.4], X1: [8.4, 12.4], X3: [5.4, 11.6] },
          "E",
        ),
        passo(
          "E conduz para o centro. D ocupa a ala esquerda.",
          {
            E: [9.4, 15],
            D: [
              [3.6, 18.6],
              [3.2, 14.4],
            ],
            X1: [8.8, 12.2],
            P: [12.2, 5.5],
          },
          "E",
        ),
        passo(
          "P abre do marcador e recebe. Os alas chegam para o apoio.",
          { P: [13, 6], F: [16.6, 8.6], D: [3.6, 9.5], X4: [11.4, 6.6], GA: [10.5, 0.9] },
          "P",
        ),
        passo("P gira e finaliza.", {}, [11.1, -0.6]),
      ]),
    },
    {
      id: "paralela-na-ala",
      nome: "Paralela na ala",
      quandoUsar: "Use quando o marcador da ala se adianta na bola.",
      desenho: desenho(TRES_UM, "F", [
        inicioDoOito,
        passo(
          "D conduz para o centro e atrai o marcador da ala.",
          {
            D: [10.5, 15.2],
            F: [
              [16.5, 19.4],
              [17, 14.6],
            ],
            X1: [10.4, 12.4],
            X2: [12, 11],
          },
          "D",
        ),
        passo(
          "F corre pela linha e recebe no espaço, atrás do marcador.",
          { F: [17.4, 7], X2: [13.4, 8.8], P: [6.2, 5.2] },
          "F",
        ),
        passo(
          "F cruza rasteiro e P chega no segundo pau.",
          { P: [7.4, 2.8], X4: [10.6, 6], GA: [11.4, 1] },
          "P",
        ),
        passo("P finaliza.", {}, [9.4, -0.6]),
      ]),
    },
  ],
};

const diagonal: Tatica = {
  id: "diagonal",
  nome: "Diagonal",
  tipo: "Movimento",
  sistema: "3-1",
  capa: { passo: 2, canto: [4.3, 3.4] },
  variantes: [
    {
      id: "nas-costas",
      nome: "Nas costas",
      quandoUsar: "Use quando o marcador da ala olha só para a bola.",
      desenho: desenho(DIAGONAL, "D", [
        passo("D toca para F.", { X1: [11.8, 12.8] }, "F"),
        passo(
          "D corre em diagonal, pelas costas do marcador.",
          {
            D: [
              [16.6, 8.2],
              [7.6, 5.6],
            ],
            X2: [12.8, 11],
            X3: [6, 9],
          },
          "F",
        ),
        passo("F lança e D recebe de frente para o gol.", { GA: [9, 1] }, "D"),
        passo("D finaliza.", {}, [11, -0.6]),
      ]),
    },
  ],
};

export const TATICAS_DE_EXEMPLO: readonly Tatica[] = [escanteio, lateral, oito, diagonal];

function passo(
  texto: string,
  rotas: Partial<Record<Peca, Rota>>,
  bola: Bola,
  bloqueio?: Posicao,
): Passo {
  const movimentos: Passo["movimentos"] = {};
  for (const [peca, rota] of Object.entries(rotas) as [Peca, Rota][]) {
    movimentos[peca] = movimentoDe(rota);
  }
  return { texto, movimentos, bola, ...(bloqueio && { bloqueio }) };
}

function movimentoDe(rota: Rota): Movimento {
  return ehCurva(rota) ? { via: rota[0], ate: rota[1] } : { ate: rota };
}

function ehCurva(rota: Rota): rota is readonly [Ponto, Ponto] {
  return Array.isArray(rota[0]);
}

function desenho(pecas: Inicio, bola: Bola, passos: Passo[]) {
  return lerDesenho({ versao: 1, inicio: { pecas, bola }, passos });
}
