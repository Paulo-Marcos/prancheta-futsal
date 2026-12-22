import { emBytes, emLetras, numeroDasLetras, numeroEmLetras } from "./base62";
import { criarAcaso } from "./taticaDeTeste";

it("devolve os mesmos bytes, seja qual for o tamanho", () => {
  const { inteiro } = criarAcaso(1);
  for (let tamanho = 0; tamanho <= 100; tamanho++) {
    const bytes = Array.from({ length: tamanho }, () => inteiro(255));
    expect(emBytes(emLetras(bytes))).toEqual(bytes);
  }
});

it.each([0, 255])("aguenta o bloco todo de %i", (byte) => {
  const bytes = new Array<number>(65).fill(byte);
  expect(emLetras(bytes)).toMatch(/^[0-9A-Za-z]+$/);
  expect(emBytes(emLetras(bytes))).toEqual(bytes);
});

it("escreve número em casas fixas", () => {
  expect(numeroEmLetras(0, 3)).toBe("000");
  expect(numeroEmLetras(61, 3)).toBe("00z");
  expect(numeroEmLetras(2 ** 32 - 1, 6)).toHaveLength(6);
  expect(numeroDasLetras(numeroEmLetras(2 ** 32 - 1, 6))).toBe(2 ** 32 - 1);
});
