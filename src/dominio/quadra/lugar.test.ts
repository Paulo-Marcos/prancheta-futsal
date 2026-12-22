import { descreverLugar, metros } from "./lugar";

it.each([
  [1.64, "1,6 m"],
  [4, "4 m"],
  [0, "0 m"],
])("fala %d metros como %s", (valor, texto) => {
  expect(metros(valor)).toBe(texto);
});

it.each([
  [[7.4, 4.1], "Na área, 1,1 m à esquerda do gol, a 4,1 m da linha de fundo"],
  [[14.5, 6], "Fora da área, 3 m à direita do gol, a 6 m da linha de fundo"],
  [[10, 6], "Na área, de frente para o gol, a 6 m da linha de fundo"],
  [[10, 6.1], "Fora da área, de frente para o gol, a 6,1 m da linha de fundo"],
  [[10, 20], "Fora da área, de frente para o gol, a 20 m da linha de fundo"],
  [[7.4, 35.9], "Na nossa área, 1,1 m à esquerda do nosso gol, a 4,1 m da nossa linha de fundo"],
  [[10, 24], "Fora da nossa área, de frente para o nosso gol, a 16 m da nossa linha de fundo"],
] as const)("descreve o ponto %j", (ponto, texto) => {
  expect(descreverLugar(ponto)).toBe(texto);
});
