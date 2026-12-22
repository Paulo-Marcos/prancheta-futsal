import { PECAS, type Bola, type Peca, type Variante } from "../jogada/jogada";
import type { Ponto } from "../quadra/medidas";
import type { Tatica } from "../tatica/tatica";
import { LIMITES } from "./formato";

/** Tem de tudo o que a tela mostra: curva, bloqueio, goleiro, tipo criado, sistema e orientação. */
export const COMPLETA: Tatica = {
  id: "mbq1x2y3-a1b2c3",
  nome: "Saída “três” 🧤",
  tipo: "Quadrante da equipe",
  sistema: "3-1",
  texto: "Todos voltam.\nSem falta!",
  capa: { passo: 1, canto: [-1.2, -1.99] },
  variantes: [
    {
      id: "variante-1",
      nome: "Principal",
      quandoUsar: "",
      desenho: {
        versao: 1,
        inicio: {
          pecas: { P: [10, 5.5], F: [10, 17.53], E: [0, 20], D: [19.99, 0.01], G: [10, 20] },
          bola: [10.07, 3],
        },
        passos: [
          {
            texto: "E corre em curva.",
            movimentos: { E: { via: [2.2, 5.8], ate: [6.4, 3.4] }, D: { ate: [16.1, 7.77] } },
            bola: "E",
            bloqueio: "P",
          },
          { texto: "", movimentos: {}, bola: [9.2, -0.7] },
        ],
      },
    },
    {
      id: "variante-2",
      nome: "Sem passos",
      quandoUsar: "Use quando não der.",
      desenho: {
        versao: 1,
        inicio: { pecas: { GA: [10, 0.8], X4: [1, 1] }, bola: "GA" },
        passos: [],
      },
    },
  ],
};

/** Um acaso que se repete: a falha de hoje é a mesma de amanhã. */
export function criarAcaso(semente: number) {
  let estado = semente;
  const fracao = () => {
    estado = (Math.imul(estado, 1_103_515_245) + 12_345) >>> 0;
    return estado / 2 ** 32;
  };
  const inteiro = (ate: number) => Math.floor(fracao() * (ate + 1));
  return { inteiro, um: <T>(itens: readonly T[]): T => itens[inteiro(itens.length - 1)]! };
}

const PALAVRAS =
  "bola passe ala fixo pivô corre marcador para que quando não a o e de do trás segundo pau, espaço " +
  "equipe pressão rápido 2x1 🧤 linha gol";

type Medidas = { variantes: number; passos: number; cheia: boolean };

/** Coordenadas em centímetros, como o editor grava, em qualquer lugar que a conferência aceita. */
export function sortearTatica(semente: number, medidas?: Medidas): Tatica {
  const { inteiro, um } = criarAcaso(semente);
  const { variantes, passos, cheia } = medidas ?? { variantes: 3, passos: 5, cheia: false };
  const sim = () => cheia || inteiro(1) === 1;
  const quantos = (maximo: number) => (cheia ? maximo : inteiro(maximo));
  const ponto = (): Ponto => [(inteiro(2300) - 150) / 100, (inteiro(4300) - 150) / 100];
  const escrever = (maximo: number) => {
    const tamanho = quantos(maximo);
    let texto = "";
    while (texto.length < tamanho) texto += `${um(PALAVRAS.split(" "))} `;
    return texto.slice(0, tamanho);
  };
  const nomear = (maximo: number) => `N${escrever(maximo - 1)}`;

  const criarVariante = (_: unknown, i: number): Variante => {
    const emQuadra = PECAS.filter((_peca, qual) => qual === 0 || sim());
    const largarBola = (): Bola => (inteiro(3) === 0 ? ponto() : um(emQuadra));
    const movimentar = (): Partial<Record<Peca, { ate: Ponto; via?: Ponto }>> =>
      Object.fromEntries(
        emQuadra
          .filter(sim)
          .map((peca) => [peca, { ate: ponto(), ...(inteiro(2) === 0 && { via: ponto() }) }]),
      );
    return {
      id: `variante-${i + 1}`,
      nome: nomear(LIMITES.nomeDaVariante),
      quandoUsar: escrever(LIMITES.quandoUsar),
      desenho: {
        versao: 1,
        inicio: {
          pecas: Object.fromEntries(emQuadra.map((peca) => [peca, ponto()])),
          bola: largarBola(),
        },
        passos: Array.from({ length: quantos(passos) }, () => ({
          texto: escrever(LIMITES.textoDoPasso),
          movimentos: movimentar(),
          bola: largarBola(),
          ...(inteiro(2) === 0 && { bloqueio: "F" as const }),
        })),
      },
    };
  };

  return {
    id: `t-${semente}`,
    nome: nomear(LIMITES.nome),
    tipo: um(["Rotação", "Marcação", "Tipo que só eu uso"]),
    ...(sim() && { sistema: um(["3-1", "4-0", "2-2"]) }),
    ...(sim() && { texto: `T${escrever(LIMITES.orientacao - 1)}` }),
    capa: { passo: 0, canto: [(inteiro(840) - 120) / 100, (inteiro(1010) - 200) / 100] },
    variantes: Array.from({ length: Math.max(1, quantos(variantes)) }, criarVariante) as [
      Variante,
      ...Variante[],
    ],
  };
}
