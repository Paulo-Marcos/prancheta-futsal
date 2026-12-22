import { arrematar, criarTatica } from "./criar";
import { lerTatica } from "./lerTatica";
import { limparTatica, limparTextos } from "./limparTatica";
import type { Tatica } from "./tatica";
import { cortarTexto, limparLinha, limparTexto } from "./textos";

const NOVA = arrematar(criarTatica({ id: "a", nome: "Nova", tipo: "Rotação", formacao: "3-1" }));
const [principal] = NOVA.variantes;

/** A mesma tática com o que se quiser em cada texto dela. */
function escreverEmTudo(texto: string, nome = texto): Tatica {
  const passo = { texto, movimentos: { E: { ate: [4, 4] as const } }, bola: "E" as const };
  const desenho = { ...principal.desenho, passos: [passo] };
  const variante = { ...principal, nome, quandoUsar: texto, desenho };
  const outra = { ...variante, id: "variante-2" };
  return { ...NOVA, nome, tipo: nome, sistema: texto, texto, variantes: [variante, outra] };
}

describe("limpar", () => {
  /** Inverte a direção, apita, volta a linha e separa por tabulação. */
  const SUJO = "\u202eUm\u0007\u2066 dois\u200f\r\ntrês\tquatro\u2028cinco";
  const EM_LINHA = "Um dois três quatro cinco";
  const EM_LINHAS = "Um dois\ntrês quatro\ncinco";

  it("alcança todo texto, e só a orientação e o quando usar têm mais de uma linha", () => {
    const limpa = limparTextos(escreverEmTudo(SUJO));
    const esperada = escreverEmTudo(EM_LINHA);
    expect(limpa).toEqual({
      ...esperada,
      texto: EM_LINHAS,
      variantes: esperada.variantes.map((variante) => ({ ...variante, quandoUsar: EM_LINHAS })),
    });
  });

  it("sem nada a tirar, o espaço que a pessoa digitou fica como está", () => {
    const comum = escreverEmTudo("Gira  e sai ");
    expect(limparTatica(comum)).toEqual(comum);
  });

  it("a quebra sai do campo de uma linha, mesmo sem mais nada a tirar", () => {
    const limpa = limparTextos(escreverEmTudo("Gira\ne sai"));
    expect([limpa.nome, limpa.tipo, limpa.sistema]).toEqual(Array(3).fill("Gira e sai"));
    const [{ nome, quandoUsar, desenho }] = limpa.variantes;
    expect([nome, desenho.passos[0]!.texto]).toEqual(["Gira e sai", "Gira e sai"]);
    expect([limpa.texto, quandoUsar]).toEqual(["Gira\ne sai", "Gira\ne sai"]);
  });

  it.each([
    ["no começo", "\u200e Saída nossa"],
    ["no meio", "Saída \u2066 nossa"],
    ["no fim", "Saída nossa \u200f"],
    ["em volta de um controle", "\u0007 Saída\u0000 nossa \u0007"],
  ])("a marca %s não deixa espaço sobrando", (_, sujo) => {
    expect(limparLinha(sujo)).toBe("Saída nossa");
  });

  it("não mexe em texto comum, nem em emoji composto ou acento separado", () => {
    const texto = "Ação  “2x1” 👨‍👩‍👧 🏴󠁧󠁢󠁳󠁣󠁴󠁿 ❤️ ac\u0327a\u0303o\n\nدفاع";
    expect(limparTexto(texto)).toBe(texto);
    expect(limparLinha("Fogo 👩🏽‍🚒")).toBe("Fogo 👩🏽‍🚒");
  });
});

describe.each([
  ["espaço de largura zero", "\u200b\u200d"],
  ["letra coreana de preenchimento", "\u3164"],
  ["braile vazio", "\u2800"],
  ["só controles", "\u0000\u202e"],
])("texto que não se vê: %s", (_, nada) => {
  it("vale como vazio", () => {
    expect([limparLinha(nada), limparTexto(nada)]).toEqual(["", ""]);
  });

  it("na tática da pessoa, o nome vira um que se vê e se corrige", () => {
    const limpa = limparTatica(escreverEmTudo(nada));
    expect(limpa).toMatchObject({ nome: "Sem nome", tipo: "Sem tipo", texto: "" });
    expect(limpa.variantes.map(({ nome }) => nome)).toEqual(["Principal", "Variante 2"]);
    expect(lerTatica(limpa)).toBe(limpa);
  });
});

/** O que já está no aparelho tem de continuar abrindo. Quem limpa é a porta de entrada e quem guarda. */
describe("a conferência aceita o que já aceitava, do jeito que está", () => {
  it.each([
    ["marca no começo", "\u200e Saída nossa"],
    ["marca no meio", "Saída \u2066 nossa"],
    ["marca no fim", "Saída nossa \u200f"],
    ["controles", "\u0007Saída\u0000 nossa\u001b"],
    ["só o que não se vê", "\u200b\u202e"],
    ["braile vazio", "\u2800"],
  ])("%s", (_, texto) => {
    const antiga = escreverEmTudo(texto);
    expect(lerTatica(antiga)).toBe(antiga);
  });

  it("orientação e passo com linhas, tabulação e espaço sobrando", () => {
    const antiga = escreverEmTudo(" Um\r\n\tdois  \u2028 ", "Um");
    expect(lerTatica(antiga)).toBe(antiga);
  });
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
