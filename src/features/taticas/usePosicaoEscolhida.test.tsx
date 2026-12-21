import { act, renderHook } from "@testing-library/react-native";
import type { Posicao } from "@/dominio/jogada/jogada";
import { lerPosicaoEscolhida } from "@/infraestrutura/aparelho/posicaoEscolhida";
import { usePosicaoEscolhida } from "./usePosicaoEscolhida";

jest.mock("@/infraestrutura/aparelho/posicaoEscolhida");

it("não troca o que a pessoa escolheu quando a leitura do aparelho chega tarde", async () => {
  let chegar: (guardada: Posicao) => void = () => {};
  jest.mocked(lerPosicaoEscolhida).mockReturnValue(new Promise((pronto) => (chegar = pronto)));
  const { result } = await renderHook(() => usePosicaoEscolhida());
  expect(result.current[0]).toBeNull();

  await act(() => result.current[1]("P"));
  await act(() => chegar("D"));
  expect(result.current[0]).toBe("P");
});
