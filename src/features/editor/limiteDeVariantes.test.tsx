import { fireEvent, render, screen } from "@testing-library/react-native";
import { LIMITES } from "@/dominio/tatica/limites";
import { OpcoesDoPasso } from "./janelas";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

it("com 20 variantes diz que é o limite, e não cria outra", async () => {
  const aoCriarVariante = jest.fn();
  const montar = (variantes: number) => (
    <OpcoesDoPasso
      passo={1}
      variantes={variantes}
      aoCriarVariante={aoCriarVariante}
      aoApagar={jest.fn()}
      aoFechar={jest.fn()}
    />
  );
  await render(montar(LIMITES.variantes));
  expect(screen.getByText("São 20 variantes, o limite da tática.")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: /^Criar variante daqui/ }));
  expect(aoCriarVariante).not.toHaveBeenCalled();

  await screen.rerender(montar(LIMITES.variantes - 1));
  expect(screen.getByText("Repete a tática até este passo")).toBeOnTheScreen();
});
