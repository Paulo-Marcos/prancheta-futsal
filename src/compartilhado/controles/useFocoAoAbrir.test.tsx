import { renderHook } from "@testing-library/react-native";
import type { ComponentRef } from "react";
import type { View } from "react-native";
import { useFocoAoAbrir } from "./useFocoAoAbrir";

const focus = jest.fn();
const alvo = { current: { focus } as unknown as ComponentRef<typeof View> };
beforeEach(() => focus.mockClear());

it("dá o foco ao nascer, a quem veio pelo teclado", async () => {
  await renderHook(() => useFocoAoAbrir(alvo, true));
  expect(focus).toHaveBeenCalledTimes(1);
});

it("não rouba o foco de quem começa a usar o teclado depois", async () => {
  const { rerender } = await renderHook(
    ({ pedido }: { pedido: boolean }) => useFocoAoAbrir(alvo, pedido),
    {
      initialProps: { pedido: false },
    },
  );
  await rerender({ pedido: true });
  expect(focus).not.toHaveBeenCalled();
});
