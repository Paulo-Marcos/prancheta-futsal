import type { Tatica } from "@/dominio/tatica/tatica";

/** Dois passos: E corre 4 m, depois chuta parado. Fácil de conferir de cabeça. */
export const TATICA: Tatica = {
  id: "paralela",
  nome: "Paralela",
  tipo: "Movimentação",
  sistema: "3-1",
  capa: { passo: 1, canto: [0, 0] },
  variantes: [
    {
      id: "chuta",
      nome: "Chuta",
      quandoUsar: "Use quando o gol está aberto.",
      desenho: {
        versao: 1,
        inicio: { pecas: { D: [16, 14], E: [4, 14], F: [10, 17], P: [10, 5] }, bola: "E" },
        passos: [
          { texto: "E conduz.", movimentos: { E: { ate: [4, 10] } }, bola: "E" },
          { texto: "E chuta.", movimentos: {}, bola: [10, -0.6] },
        ],
      },
    },
    {
      id: "passa",
      nome: "Passa",
      quandoUsar: "Use quando o goleiro sai.",
      desenho: {
        versao: 1,
        inicio: { pecas: { D: [16, 14], E: [4, 14], F: [10, 17], P: [10, 5] }, bola: "E" },
        passos: [{ texto: "E passa para P.", movimentos: {}, bola: "P" }],
      },
    },
  ],
};
