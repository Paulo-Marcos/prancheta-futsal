import { filtrarTaticas, type Tatica } from "./tatica";

const tatica = (nome: string, tipo: Tatica["tipo"]): Tatica => ({
  id: nome,
  nome,
  tipo,
  capa: { passo: 0, canto: [0, 0] },
  variantes: [
    {
      id: "a",
      nome: "A",
      quandoUsar: "",
      desenho: { versao: 1, inicio: { pecas: { D: [1, 1] }, bola: "D" }, passos: [] },
    },
  ],
});
const taticas = [
  tatica("Escanteio com bloqueio", "Bola parada ofensiva"),
  tatica("Oito por trás", "Rotação"),
  tatica("Diagonal", "Movimentação"),
];
const nomes = (busca: string, tipo: Tatica["tipo"] | null = null) =>
  filtrarTaticas(taticas, { busca, tipo }).map((t) => t.nome);

describe("filtro de táticas", () => {
  it("mostra tudo sem busca nem tipo", () => {
    expect(nomes("  ")).toHaveLength(3);
  });

  it("acha pelo nome sem ligar para acento nem maiúscula", () => {
    expect(nomes("TRAS")).toEqual(["Oito por trás"]);
  });

  it("junta busca e tipo", () => {
    expect(nomes("", "Rotação")).toEqual(["Oito por trás"]);
    expect(nomes("escanteio", "Rotação")).toEqual([]);
  });
});
