import { ehHora, minutosEntre, nomearHora, somarMinutosAHora } from "./hora";

it("aceita só hora de relógio", () => {
  for (const hora of ["00:00", "09:05", "23:59"]) expect(ehHora(hora)).toBe(true);
  for (const hora of ["24:00", "9:05", "20:60", "20h", 20]) expect(ehHora(hora)).toBe(false);
});

it("conta os minutos, também quando passa da meia-noite", () => {
  expect(minutosEntre("20:00", "21:30")).toBe(90);
  expect(minutosEntre("23:00", "00:30")).toBe(90);
  expect(minutosEntre("22:30", "00:00")).toBe(90);
  expect(minutosEntre("20:00", "20:00")).toBe(0);
});

it("soma dando a volta no relógio", () => {
  expect(somarMinutosAHora("23:15", 90)).toBe("00:45");
  expect(somarMinutosAHora("00:15", -30)).toBe("23:45");
});

it("fala a hora como a equipe fala", () => {
  expect(["20:00", "21:30", "07:05", "00:00"].map(nomearHora)).toEqual([
    "20h",
    "21h30",
    "7h05",
    "0h",
  ]);
});
