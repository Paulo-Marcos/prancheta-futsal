import { conselhoDoResultado, fraseDaResposta } from "./fraseDaResposta";

it.each([
  [{ acertou: true, ficaParado: false, distanciaEmMetros: 1.64 }, "Certo, a 1,6 m do combinado"],
  [{ acertou: false, ficaParado: false, distanciaEmMetros: 8.16 }, "A 8,2 m do combinado"],
  [{ acertou: true, ficaParado: true, distanciaEmMetros: 0.3 }, "Certo, você fica parado"],
  [{ acertou: false, ficaParado: true, distanciaEmMetros: 5 }, "Era para ficar parado"],
])("resume a resposta %j", (resposta, frase) => {
  expect(fraseDaResposta(resposta)).toBe(frase);
});

it.each([
  [[true, true], "Você sabe a sua parte."],
  [[true, false], "Toque no passo 2 para rever."],
  [[false, true, false], "Toque nos passos 1 e 3 para rever."],
  [[false, false, false], "Toque nos passos 1, 2 e 3 para rever."],
  [[false, false, false, false], "Toque num passo para rever."],
])("aconselha quem respondeu %j", (respostas, conselho) => {
  expect(conselhoDoResultado(respostas)).toBe(conselho);
});
