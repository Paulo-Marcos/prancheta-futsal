import { fireEvent, render, screen } from "@testing-library/react-native";
import { Platform, Pressable } from "react-native";
import { pararNaPonta } from "./pararNaPonta";

afterEach(() => jest.restoreAllMocks());

it("na ponta, não age e diz que está desativado; fora dela, age", async () => {
  const aoTocar = jest.fn();
  const tela = (naPonta: boolean) => (
    <Pressable {...pararNaPonta(naPonta, aoTocar)} role="button" aria-label="Subir" />
  );
  const { rerender } = await render(tela(true));
  await fireEvent.press(screen.getByRole("button"));
  expect(aoTocar).not.toHaveBeenCalled();
  expect(screen.getByRole("button")).toBeDisabled();
  await rerender(tela(false));
  await fireEvent.press(screen.getByRole("button"));
  expect(aoTocar).toHaveBeenCalledTimes(1);
});

it("nunca usa `disabled`, que no navegador tira o foco do botão", () => {
  jest.replaceProperty(Platform, "OS", "web");
  const setAttribute = jest.fn();
  const props = pararNaPonta(true, jest.fn());
  props.ref({ setAttribute } as never);
  expect(setAttribute).toHaveBeenCalledWith("aria-disabled", "true");
  expect(props).not.toHaveProperty("disabled");
});
