import { ehChute } from "./bolaSolta";
import type { Bola, Desenho } from "./jogada";
import { descreverAcao } from "./acaoDaPosicao";
import { trajetoriasDoPasso } from "./trajetoria";

/** E, em [4, 14], larga a bola. */
const largarEm = (bola: Bola): Desenho => ({
  versao: 1,
  inicio: { pecas: { E: [4, 14], P: [10, 5] }, bola: "E" },
  passos: [{ texto: "", movimentos: {}, bola }],
});

const chute = ["Você finaliza", "chute"];
const passe = ["Você toca no espaço", "passe"];

it.each<[string, Bola, string[]]>([
  ["no fundo da rede", [10, -0.7], chute],
  ["na linha do gol", [10, 0], chute],
  ["na mão do goleiro, 1 m à frente do gol", [10, 1], chute],
  ["encostada na trave, por fora", [8, 0], chute],
  ["no limite da folga", [6.5, 2], chute],
  ["um palmo além da folga, à frente", [10, 2.2], passe],
  ["um palmo além da folga, ao lado", [13.7, 0.5], passe],
  ["na linha de fundo, longe do gol", [2, 0], passe],
  ["no meio da quadra", [12, 6], passe],
])("bola solta %s: o texto e a seta contam a mesma coisa", (_, bola, contado) => {
  const desenho = largarEm(bola);
  expect([descreverAcao(desenho, 1, "E"), trajetoriasDoPasso(desenho, 1)[0]!.tipo]).toEqual(
    contado,
  );
});

it("bola com alguém nunca é chute, nem com o goleiro", () => {
  expect([ehChute("P"), ehChute("GA")]).toEqual([false, false]);
});
