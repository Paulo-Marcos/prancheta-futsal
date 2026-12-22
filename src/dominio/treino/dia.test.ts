import {
  diaDaSemana,
  diasEntre,
  ehDia,
  mudarDeMes,
  nomearDia,
  nomearMes,
  semanasDoMes,
  somarDias,
  somarMeses,
} from "./dia";

it("aceita só dia que existe, com o ano bissexto", () => {
  for (const dia of ["2026-12-31", "2028-02-29", "2000-02-29"]) expect(ehDia(dia)).toBe(true);
  for (const dia of [
    "2027-02-29",
    "2100-02-29",
    "2026-13-01",
    "2026-04-31",
    "2026-1-1",
    "",
    null,
  ]) {
    expect(ehDia(dia)).toBe(false);
  }
});

it("vira o mês, o ano e fevereiro de ano bissexto", () => {
  expect(somarDias("2026-11-30", 1)).toBe("2026-12-01");
  expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
  expect(somarDias("2027-01-01", -1)).toBe("2026-12-31");
  expect(somarDias("2028-02-28", 1)).toBe("2028-02-29");
  expect(somarDias("2027-02-28", 1)).toBe("2027-03-01");
  expect(somarMeses("2026-12", 1)).toBe("2027-01");
  expect(somarMeses("2027-01", -1)).toBe("2026-12");
  expect(diasEntre("2028-02-01", "2028-03-01")).toBe(29);
});

it("no mês sem aquele dia, fica no último", () => {
  expect(mudarDeMes("2027-01-31", 1)).toBe("2027-02-28");
  expect(mudarDeMes("2028-03-31", -1)).toBe("2028-02-29");
  expect(mudarDeMes("2026-12-22", 1)).toBe("2027-01-22");
});

it("começa a semana na segunda", () => {
  expect(diaDaSemana("2026-12-21")).toBe(0);
  expect(diaDaSemana("2026-12-27")).toBe(6);
  const [primeira, ...outras] = semanasDoMes("2026-12");
  // 1º de dezembro de 2026 é terça.
  expect(primeira).toEqual([null, ...[1, 2, 3, 4, 5, 6].map((n) => `2026-12-0${n}`)]);
  expect(outras.at(-1)).toEqual([
    "2026-12-28",
    "2026-12-29",
    "2026-12-30",
    "2026-12-31",
    null,
    null,
    null,
  ]);
});

it.each([
  ["2027-02", 4],
  ["2026-12", 5],
  ["2026-08", 6],
])("%s ocupa %i linhas, cada dia uma vez só", (mes, linhas) => {
  const semanas = semanasDoMes(mes);
  expect(semanas).toHaveLength(linhas);
  expect(semanas.every((semana) => semana.length === 7)).toBe(true);
  const dias = semanas.flat().filter((dia) => dia !== null);
  expect(new Set(dias).size).toBe(dias.length);
  expect(dias.map((dia) => diaDaSemana(dia!))).toEqual(
    dias.map((_, i) => (diaDaSemana(dias[0]!) + i) % 7),
  );
});

it("dá o nome como se fala", () => {
  expect(nomearDia("2026-12-22")).toBe("Terça, 22 de dezembro");
  expect(nomearDia("2027-05-01")).toBe("Sábado, 1º de maio");
  expect(nomearMes("2027-03")).toBe("Março de 2027");
});

it("diz o ano só quando não é o de hoje", () => {
  expect(nomearDia("2026-01-05", "2026-12-22")).toBe("Segunda, 5 de janeiro");
  expect(nomearDia("2027-01-05", "2026-12-22")).toBe("Terça, 5 de janeiro de 2027");
  expect(nomearDia("2025-12-31", "2026-12-22")).toBe("Quarta, 31 de dezembro de 2025");
});

describe("horário de verão", () => {
  const LOCAIS = [
    "getDate",
    "getDay",
    "getHours",
    "getMonth",
    "getFullYear",
    "getTimezoneOffset",
  ] as const;
  afterEach(() => jest.restoreAllMocks());

  // Em 4/11/2018 a meia-noite não existiu em São Paulo: quem soma 24 horas à data local repete um dia.
  it("a conta nunca olha o fuso do aparelho", () => {
    for (const metodo of LOCAIS) {
      jest.spyOn(Date.prototype, metodo).mockImplementation(() => {
        throw new Error(`usou ${metodo}`);
      });
    }
    expect(somarDias("2018-11-03", 1)).toBe("2018-11-04");
    expect(somarDias("2018-11-04", 1)).toBe("2018-11-05");
    expect(diasEntre("2018-11-03", "2018-11-05")).toBe(2);
    expect(semanasDoMes("2018-11").flat().filter(Boolean)).toHaveLength(30);
    expect(nomearDia("2018-11-04")).toBe("Domingo, 4 de novembro");
  });
});
