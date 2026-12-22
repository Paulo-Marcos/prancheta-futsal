import { acompanharRelogio, lerRelogio } from "./relogio";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it("lê o dia e a hora locais, não os de Londres", () => {
  // Montada com a data local: 23h50 do dia 31 aqui pode já ser dia 1º em UTC.
  jest.setSystemTime(new Date(2026, 11, 31, 23, 50));
  expect(lerRelogio()).toEqual({ dia: "2026-12-31", hora: "23:50" });
  jest.setSystemTime(new Date(2027, 0, 1, 0, 5));
  expect(lerRelogio()).toEqual({ dia: "2027-01-01", hora: "00:05" });
});

it("confere de tempo em tempo e para quando ninguém mais olha", () => {
  const conferir = jest.fn();
  const parar = acompanharRelogio(conferir);
  jest.advanceTimersByTime(60_000);
  const vezes = conferir.mock.calls.length;
  expect(vezes).toBeGreaterThanOrEqual(1);
  parar();
  jest.advanceTimersByTime(60_000);
  expect(conferir).toHaveBeenCalledTimes(vezes);
});
