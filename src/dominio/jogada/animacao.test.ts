import type { Desenho } from "./jogada";
import { pontoDaBola, quadroApos } from "./quadro";
import { animacaoDaJogada, AMOSTRAS_POR_PASSO, comprimento, ondular } from "./trajetoria";
import type { Ponto } from "../quadra/medidas";

const desenho: Desenho = {
  versao: 1,
  inicio: { pecas: { D: [16, 14], E: [4, 14] }, bola: "D" },
  passos: [
    { texto: "", movimentos: { D: { ate: [10, 14] } }, bola: "D" },
    { texto: "", movimentos: { E: { via: [2, 8], ate: [6, 4] } }, bola: "E" },
  ],
};

describe("animação da jogada inteira", () => {
  it.each(["D", "E", "bola"] as const)("passa por cada fim de passo de %s", (peca) => {
    const { x, y } = animacaoDaJogada(desenho, peca);
    for (const passos of [0, 1, 2]) {
      const quadro = quadroApos(desenho, passos);
      const esperado = peca === "bola" ? pontoDaBola(quadro) : quadro.pecas[peca]!;
      const amostra = passos * AMOSTRAS_POR_PASSO;
      expect(x[amostra]).toBeCloseTo(esperado[0]);
      expect(y[amostra]).toBeCloseTo(esperado[1]);
    }
    expect(x).toHaveLength(2 * AMOSTRAS_POR_PASSO + 1);
  });

  it("tem uma amostra só quando a jogada ainda não tem passos", () => {
    expect(animacaoDaJogada({ ...desenho, passos: [] }, "D")).toEqual({ x: [16], y: [14] });
  });
});

describe("condução ondulada", () => {
  const reta = (tamanho: number): Ponto[] => [
    [0, 0],
    [tamanho, 0],
  ];

  it("nasce e morre suave, sem dente nas pontas", () => {
    const onda = ondular(reta(10), 0.34, 1.15);
    const alturaPerto = (x: number) =>
      Math.max(...onda.filter((p) => Math.abs(p[0] - x) < 0.35).map((p) => Math.abs(p[1])));
    expect(alturaPerto(0)).toBeLessThan(0.2);
    expect(alturaPerto(10)).toBeLessThan(0.2);
    expect(alturaPerto(5)).toBeGreaterThan(0.3);
  });

  it("ondula ao longo do caminho todo, sem trecho reto no fim", () => {
    const onda = ondular(reta(10), 0.34, 1.15);
    const doFim = onda.filter((p) => p[0] > 9 && p[0] < 10);
    expect(Math.max(...doFim.map((p) => Math.abs(p[1])))).toBeGreaterThan(0.1);
  });

  it("mostra a onda também numa condução curta", () => {
    expect(comprimento(ondular(reta(1.5), 0.34, 1.15))).toBeGreaterThan(1.6);
  });
});
