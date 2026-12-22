import { acharTipo, juntarTipos, limparTipo, TIPO_INICIAL, TIPOS_DE_REFERENCIA } from "./tipos";

it("a lista de referência não se repete e traz o tipo que vem marcado", () => {
  expect(juntarTipos([])).toEqual(TIPOS_DE_REFERENCIA);
  expect(TIPOS_DE_REFERENCIA).toContain(TIPO_INICIAL);
  TIPOS_DE_REFERENCIA.forEach((tipo, i) => {
    expect(TIPOS_DE_REFERENCIA.findIndex((outro) => acharTipo([outro], tipo))).toBe(i);
  });
});

it("põe os da pessoa depois, em ordem alfabética e sem repetir", () => {
  const daPessoa = ["Quadrante", "contra-ataque", "Área", "ROTACAO", "Contra-Ataque"];
  expect(juntarTipos(daPessoa).slice(TIPOS_DE_REFERENCIA.length)).toEqual([
    "Área",
    "contra-ataque",
    "Quadrante",
  ]);
});

it.each(["rotação", "ROTACAO", "  Rotação  "])("%j é o mesmo tipo que Rotação", (nome) => {
  expect(acharTipo(TIPOS_DE_REFERENCIA, nome)).toBe("Rotação");
});

it("espaço no meio também não faz um tipo novo", () => {
  expect(limparTipo("  Saída   de pressão ")).toBe("Saída de pressão");
  expect(acharTipo(TIPOS_DE_REFERENCIA, "saida  de  pressao")).toBe("Saída de pressão");
  expect(acharTipo(TIPOS_DE_REFERENCIA, "Contra-ataque")).toBeUndefined();
});
