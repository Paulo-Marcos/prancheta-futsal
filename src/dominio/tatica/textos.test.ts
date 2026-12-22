import { arrematar, criarTatica } from "./criar";
import { lerTatica } from "./lerTatica";
import type { Tatica } from "./tatica";
import { cortarTexto } from "./textos";

const NOVA = arrematar(criarTatica({ id: "a", nome: "Nova", tipo: "Rotação", formacao: "3-1" }));
const [principal] = NOVA.variantes;
/** Inverte a direção, apita, volta a linha e separa por tabulação. */
const SUJO = "\u202eUm\u0007\u2066 dois\u200f\r\ntrês\tquatro\u2028cinco";
const EM_LINHA = "Um dois três quatro cinco";
const EM_LINHAS = "Um dois\ntrês quatro\ncinco";

it("limpa o que se lê de fora, e só a orientação e o quando usar têm mais de uma linha", () => {
  const passo = { texto: SUJO, movimentos: { E: { ate: [4, 4] } }, bola: "E" };
  const desenho = { ...principal.desenho, passos: [passo] };
  const lida = lerTatica({
    ...NOVA,
    nome: SUJO,
    tipo: SUJO,
    sistema: SUJO,
    texto: SUJO,
    variantes: [{ ...principal, nome: SUJO, quandoUsar: SUJO, desenho }],
  });
  expect(lida).toMatchObject({
    nome: EM_LINHA,
    tipo: EM_LINHA,
    sistema: EM_LINHA,
    texto: EM_LINHAS,
  });
  const [variante] = lida.variantes;
  expect(variante).toMatchObject({ nome: EM_LINHA, quandoUsar: EM_LINHAS });
  expect(variante.desenho.passos[0]!.texto).toBe(EM_LINHA);
});

it("não mexe em texto comum, nem em emoji composto ou acento separado", () => {
  const texto = "Ação  “2x1” 👨‍👩‍👧 🏴󠁧󠁢󠁳󠁣󠁴󠁿 ❤️ ac\u0327a\u0303o\n\nدفاع";
  const tatica: Tatica = { ...NOVA, nome: "Fogo 👩🏽‍🚒", texto };
  expect(lerTatica(tatica)).toEqual(tatica);
});

it.each([
  ["espaço de largura zero", "\u200b\u200d"],
  ["letra coreana de preenchimento", "\u3164"],
  ["braile vazio", "\u2800"],
  ["só controles", "\u0000\u202e"],
])("recusa nome que não se vê: %s", (_, nome) => {
  expect(() => lerTatica({ ...NOVA, nome })).toThrow("nome");
  expect(() => lerTatica({ ...NOVA, tipo: nome })).toThrow("tipo");
  expect(() => lerTatica({ ...NOVA, variantes: [{ ...principal, nome }] })).toThrow("nome");
});

it.each([
  ["Gol", 3, "Gol"],
  ["Gol de letra", 5, "Gol d"],
  ["Gol 🧤🧤", 7, "Gol 🧤"],
  ["Gol 👩🏽‍🚒", 9, "Gol "],
  ["Gol 👩🏽‍🚒", 11, "Gol 👩🏽‍🚒"],
  ["Gol 🇧🇷🇧🇷", 10, "Gol 🇧🇷"],
  ["ac\u0327a", 2, "a"],
])("corta %s em %i sem partir uma letra", (texto, maximo, cortado) => {
  expect(cortarTexto(texto, maximo)).toBe(cortado);
});
