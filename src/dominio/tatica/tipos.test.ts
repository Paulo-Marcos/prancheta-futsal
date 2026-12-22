import {
  acharTipo,
  agruparTipos,
  limparTipo,
  ordenarTipos,
  TAMANHO_DO_TIPO,
  TIPO_INICIAL,
  TIPOS_DE_REFERENCIA,
} from "./tipos";

it("a lista de referência é válida, não se repete e traz o tipo que vem marcado", () => {
  expect(TIPOS_DE_REFERENCIA).toContain(TIPO_INICIAL);
  TIPOS_DE_REFERENCIA.forEach((tipo, i) => {
    expect(limparTipo(tipo)).toBe(tipo);
    expect(tipo.length).toBeLessThanOrEqual(TAMANHO_DO_TIPO);
    expect(TIPOS_DE_REFERENCIA.findIndex((outro) => acharTipo([outro], tipo))).toBe(i);
  });
});

it("o grupo da equipe só aparece quando existe tipo criado", () => {
  const nomes = (daPessoa: string[]) => agruparTipos(daPessoa).map(({ nome }) => nome);
  expect(nomes([])).toEqual([
    "Com a bola",
    "Sem a bola",
    "Transição",
    "Bola parada",
    "Número diferente em quadra",
  ]);
  expect(nomes(["ROTACAO"])).toEqual(nomes([]));
  expect(nomes(["Quadrante"])).toEqual([...nomes([]), "Criados pela equipe"]);
});

it("os da equipe vêm em ordem alfabética e sem repetir", () => {
  const daPessoa = ["Quadrante", "tiro livre", "Área", "ROTACAO", "Tiro Livre"];
  expect(agruparTipos(daPessoa).at(-1)!.tipos).toEqual(["Área", "Quadrante", "tiro livre"]);
});

it("em uso são só os que alguma tática tem, na ordem da escolha", () => {
  const usados = ["Quadrante", "Goleiro-linha", "Rotação", "Rotação"];
  expect(ordenarTipos(usados)).toEqual(["Rotação", "Goleiro-linha", "Quadrante"]);
});

it.each(["rotação", "ROTACAO", "  Rotação  "])("%j é o mesmo tipo que Rotação", (nome) => {
  expect(acharTipo(TIPOS_DE_REFERENCIA, nome)).toBe("Rotação");
});

it("espaço no meio também não faz um tipo novo", () => {
  expect(limparTipo("  Saída   de pressão ")).toBe("Saída de pressão");
  expect(acharTipo(TIPOS_DE_REFERENCIA, "saida  de  pressao")).toBe("Saída de pressão");
  expect(acharTipo(TIPOS_DE_REFERENCIA, "Quadrante")).toBeUndefined();
});

it("a marca que não se vê não faz outro tipo", () => {
  expect(acharTipo(["Quadrante"], "\u200e Quadrante")).toBe("Quadrante");
  const usados = ["\u200e Quadrante", "Quadrante", "\u200b", "Rotação\u200f"];
  expect(agruparTipos(usados).at(-1)!.tipos).toEqual(["Quadrante"]);
  expect(ordenarTipos(usados)).toEqual(["Rotação", "Quadrante"]);
});
