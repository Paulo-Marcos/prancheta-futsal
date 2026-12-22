import { copiarTatica, criarTatica, nomearCopia } from "./criar";
import { LIMITES } from "./limites";
import { cortarTexto } from "./textos";

/** Letras que ocupam dois lugares ou mais. Cortadas ao meio, o banco recusa a tática inteira. */
const BOLA = "⚽️";
const FOGO = "🔥";
const temMetade = (texto: string) => /\p{Surrogate}/u.test(texto);

it.each([
  ["cabe por inteiro", "abc" + FOGO, 5, "abc" + FOGO],
  ["não cabe, e sai por inteiro", "abcd" + FOGO, 5, "abcd"],
  ["o campo do celular já cortou ao meio", "abcd" + FOGO.slice(0, 1), 5, "abcd"],
  ["a metade ficou no meio do texto", FOGO.slice(1) + "abc", 5, "abc"],
  ["bola com a cor junto", "abcd" + BOLA, 5, "abcd"],
])("cortar com emoji no fim: %s", (_, texto, maximo, cortado) => {
  expect(cortarTexto(texto, maximo)).toBe(cortado);
});

it("o nome da cópia cabe no limite, sem meio emoji e dizendo que é cópia", () => {
  const nome = nomearCopia(FOGO.repeat(LIMITES.nome / 2), LIMITES.nome);
  expect(nome.length).toBeLessThanOrEqual(LIMITES.nome);
  expect(temMetade(nome)).toBe(false);
  expect(nome).toMatch(/ \(cópia\)$/);
});

it("copiar uma tática de nome cheio não passa do limite", () => {
  const cheia = criarTatica({
    id: "a",
    nome: "n".repeat(LIMITES.nome),
    tipo: "Rotação",
    formacao: "3-1",
  });
  expect(copiarTatica(cheia, { id: "b", nome: "" }).nome).toHaveLength(LIMITES.nome);
});
