import { descreverAcao } from "./acaoDaPosicao";
import type { Desenho, Passo } from "./jogada";

/** E tem a bola em [4, 14]; P espera em [10, 5]. */
function comPasso(passo: Partial<Passo>, bola: Desenho["inicio"]["bola"] = "E"): Desenho {
  return {
    versao: 1,
    inicio: { pecas: { D: [16, 14], E: [4, 14], F: [10, 17], P: [10, 5] }, bola },
    passos: [{ texto: "", movimentos: {}, bola, ...passo }],
  };
}
const corre = { ate: [8, 10] } as const;

it.each<[string, Desenho, string]>([
  ["fica no lugar", comPasso({}, "D"), "Você fica parado"],
  ["segura a bola sem sair do lugar", comPasso({}), "Você fica parado"],
  ["assenta 5 cm", comPasso({ movimentos: { E: { ate: [4.05, 14] } } }, "D"), "Você fica parado"],
  ["corre sem a bola", comPasso({ movimentos: { E: corre } }, "D"), "Você corre"],
  ["corre com a bola", comPasso({ movimentos: { E: corre } }), "Você conduz"],
  ["dá a bola", comPasso({ bola: "P" }), "Você passa"],
  ["dá a bola e sai", comPasso({ bola: "P", movimentos: { E: corre } }), "Você passa e corre"],
  ["lança no espaço", comPasso({ bola: [12, 6] }), "Você toca no espaço"],
  [
    "lança no espaço e sai",
    comPasso({ bola: [12, 6], movimentos: { E: corre } }),
    "Você toca no espaço e corre",
  ],
  ["chuta ao gol", comPasso({ bola: [10, -0.6] }), "Você finaliza"],
  ["põe a bola na linha, fora do gol", comPasso({ bola: [2, 0] }), "Você toca no espaço"],
  ["ganha a bola parado", comPasso({ bola: "E" }, "D"), "Você recebe"],
  ["pega a bola solta", comPasso({ bola: "E" }, [6, 6]), "Você recebe"],
  [
    "ganha a bola na corrida",
    comPasso({ bola: "E", movimentos: { E: corre } }, "D"),
    "Você corre e recebe",
  ],
  ["bloqueia parado", comPasso({ bloqueio: "E" }, "D"), "Você bloqueia"],
  [
    "vai até o bloqueio",
    comPasso({ bloqueio: "E", movimentos: { E: corre } }, "D"),
    "Você corre e bloqueia",
  ],
  [
    "faz três coisas",
    comPasso({ bola: "P", bloqueio: "E", movimentos: { E: corre } }),
    "Você passa e bloqueia",
  ],
])("quando E %s", (_, desenho, frase) => {
  expect(descreverAcao(desenho, 1, "E")).toBe(frase);
});

it("não inventa para quem não está em quadra, nem fora dos passos", () => {
  const { inicio, ...resto } = comPasso({});
  const semE: Desenho = { ...resto, inicio: { bola: "D", pecas: { D: [16, 14] } } };
  expect(descreverAcao(semE, 1, "E")).toBeNull();
  expect(descreverAcao({ ...resto, inicio }, 0, "E")).toBeNull();
  expect(descreverAcao({ ...resto, inicio }, 2, "E")).toBeNull();
});
