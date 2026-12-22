import { acharDoDia, acharProximos, dizerQuando, jaTerminou, type Agora } from "./agenda";
import { cancelarTreino, criarTreino, type Treino } from "./treino";

const treino = (dia: string, comeca = "20:00", termina = "21:30"): Treino => ({
  ...criarTreino({ id: `${dia} ${comeca}`, dia }),
  comeca,
  termina,
});
const as = (dia: string, hora: string): Agora => ({ dia, hora });
const SEGUNDA = as("2026-12-21", "15:00");

it("os próximos vêm em ordem, sem os que terminaram e com os cancelados", () => {
  const cancelado = cancelarTreino(treino("2026-12-24"));
  const lista = [
    treino("2027-01-05"),
    treino("2026-12-22", "20:00"),
    treino("2026-12-20"),
    cancelado,
    treino("2026-12-22", "07:00", "08:00"),
  ];
  expect(acharProximos(lista, SEGUNDA).map(({ id }) => id)).toEqual([
    "2026-12-22 07:00",
    "2026-12-22 20:00",
    "2026-12-24 20:00",
    "2027-01-05 20:00",
  ]);
});

it("acha todos os treinos do dia, por hora", () => {
  const lista = [
    treino("2026-12-22", "20:00"),
    treino("2026-12-23"),
    treino("2026-12-22", "09:00"),
  ];
  expect(acharDoDia(lista, "2026-12-22").map(({ comeca }) => comeca)).toEqual(["09:00", "20:00"]);
});

it("só termina na hora do fim", () => {
  const hoje = treino("2026-12-21");
  expect(jaTerminou(hoje, as("2026-12-21", "21:29"))).toBe(false);
  expect(jaTerminou(hoje, as("2026-12-21", "21:30"))).toBe(true);
});

it("o que passa da meia-noite ainda vale depois dela, até no último dia do ano", () => {
  const virada = treino("2026-12-31", "23:00", "00:30");
  expect(jaTerminou(virada, as("2026-12-31", "23:59"))).toBe(false);
  expect(jaTerminou(virada, as("2027-01-01", "00:10"))).toBe(false);
  expect(jaTerminou(virada, as("2027-01-01", "00:30"))).toBe(true);
  expect(dizerQuando(virada, as("2027-01-01", "00:10"))).toBe("Agora, até 0h30");
  // E continua sendo do dia em que começou.
  expect(acharDoDia([virada], "2026-12-31")).toEqual([virada]);
  expect(acharDoDia([virada], "2027-01-01")).toEqual([]);
});

it.each([
  ["2026-12-21", "Hoje, 20h"],
  ["2026-12-22", "Amanhã, 20h"],
  ["2026-12-29", "Terça, 20h"],
  ["2027-01-05", "5 de janeiro de 2027, 20h"],
  ["2026-12-15", "15 de dezembro, 20h"],
])("em 21/12, o treino de %s é %s", (dia, texto) => {
  expect(dizerQuando(treino(dia), SEGUNDA)).toBe(texto);
});

it("na semana que vira o ano ainda basta o dia da semana", () => {
  expect(dizerQuando(treino("2027-01-02"), as("2026-12-28", "10:00"))).toBe("Sábado, 20h");
});

it("treino cancelado não está acontecendo agora", () => {
  const cancelado = cancelarTreino(treino("2026-12-21"));
  expect(dizerQuando(cancelado, as("2026-12-21", "20:30"))).toBe("Hoje, 20h");
});
