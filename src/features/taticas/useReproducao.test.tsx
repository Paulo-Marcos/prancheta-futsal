import { act, renderHook } from "@testing-library/react-native";
import { DURACAO_DO_PASSO, useReproducao } from "./useReproducao";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const abrir = async () => (await renderHook(() => useReproducao(3))).result;
const esperar = (ms: number) => act(() => jest.advanceTimersByTime(ms));

it("anima do fim do passo anterior até o fim do passo pedido", async () => {
  const controle = await abrir();
  await act(() => controle.current.mostrarPasso(2));
  expect(controle.current.passo).toBe(2);
  expect(controle.current.tempo.get()).toBe(1);
  await esperar(DURACAO_DO_PASSO / 2);
  expect(controle.current.tempo.get()).toBeGreaterThan(1);
  expect(controle.current.tempo.get()).toBeLessThan(2);
  await esperar(DURACAO_DO_PASSO);
  expect(controle.current.tempo.get()).toBe(2);
});

it("não passa do último passo", async () => {
  const controle = await abrir();
  await act(() => controle.current.irPara(3));
  await act(() => controle.current.avancar());
  expect(controle.current.passo).toBe(3);
});

it("não deixa a reprodução correndo depois que a pessoa sai da tela", async () => {
  const { result, unmount } = await renderHook(() => useReproducao(3));
  await act(() => result.current.reproduzirTudo());
  await esperar(DURACAO_DO_PASSO + 100);
  const { tempo } = result.current;
  await unmount();
  await esperar(20_000);
  expect(tempo.get()).toBe(1);
});
