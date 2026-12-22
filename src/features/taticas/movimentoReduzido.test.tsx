import { act, renderHook } from "@testing-library/react-native";
import { withTiming } from "react-native-reanimated";
import { useReproducao } from "./useReproducao";

jest.mock("react-native-reanimated", () => ({
  __esModule: true,
  ...jest.requireActual("react-native-reanimated"),
  useReducedMotion: () => true,
  withTiming: jest.fn(),
}));

/** Quem pede menos movimento no aparelho troca de passo na hora, sem animação nem espera. */
it("respeita movimento reduzido ao avançar, ao reproduzir tudo e ao voltar", async () => {
  const { result } = await renderHook(() => useReproducao(3));

  await act(() => result.current.avancar());
  expect(result.current.passo).toBe(1);
  expect(result.current.tempo.get()).toBe(1);

  await act(() => result.current.reproduzirTudo());
  expect(result.current.passo).toBe(3);
  expect(result.current.tempo.get()).toBe(3);
  // Não há reprodução para parar.
  expect(result.current.tocando).toBe(false);
  await act(() => result.current.deslizarAte(1));
  expect(result.current.passo).toBe(1);
  expect(result.current.tempo.get()).toBe(1);
  expect(withTiming).not.toHaveBeenCalled();
});
