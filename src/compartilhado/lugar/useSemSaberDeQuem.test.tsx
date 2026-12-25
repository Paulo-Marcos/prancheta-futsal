import { renderHook } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { ligarPacote, buscarPacote, type Pacote } from "./pacote";
import { useSemSaberDeQuem } from "./useEquipeDaLista";

// Sem os tipos dele no projeto.
const { renderToString } = jest.requireActual<{ renderToString: (peca: ReactElement) => string }>(
  "react-dom/server",
);
let vistos: boolean[] = [];
function Lista() {
  vistos.push(useSemSaberDeQuem(true));
  return null;
}

beforeEach(async () => {
  vistos = [];
  ligarPacote(async () => ({ lerUltimaEquipe: () => undefined }) as unknown as Pacote);
  await buscarPacote();
});

it("dentro do app, a lista que abre sem se saber de quem é espera", async () => {
  const { result } = await renderHook(() => useSemSaberDeQuem(true));
  expect(result.current).toBe(true);
});

it("a página exportada começa igual ao que foi exportado, mesmo com o código da equipe já aberto", () => {
  renderToString(<Lista />);
  expect(vistos).toEqual([false]);
});
