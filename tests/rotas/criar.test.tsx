import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";

/** As telas de verdade, com o roteador de verdade: é aqui que uma tela segura a saída da outra. */

let pagina: Awaited<ReturnType<typeof renderRouter>>;
const endereco = () => pagina.getPathname();
async function tocar(nome: string | RegExp) {
  await act(() => jest.advanceTimersByTime(1000));
  await fireEvent.press((await screen.findAllByRole("button", { name: nome })).at(-1)!);
}

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  pagina = await renderRouter("./app", { initialUrl: "/" });
  await act(() => router.push("/criar"));
  await fireEvent.changeText(screen.getByLabelText(/^Nome/), "Minha");
  await tocar("Continuar");
  await tocar("Copiar pronta");
  expect(endereco()).toBe("/criar/copiar");
});
afterEach(() => jest.useRealTimers());

it("depois de copiar e concluir, um toque na seta já leva para Táticas", async () => {
  await tocar(/^Diagonal/);
  expect(endereco()).toBe("/criar/quadra");
  await tocar("Concluir");
  expect(endereco()).toMatch(/^\/tatica\//);
  await act(() => jest.advanceTimersByTime(1000));
  await fireEvent.press(screen.getAllByLabelText("Voltar para Táticas").at(-1)!);
  expect(endereco()).toBe("/");
});

it("o voltar do aparelho também: Criar não fica entre a tática e a lista", async () => {
  await tocar(/^Diagonal/);
  await tocar("Concluir");
  await act(() => router.back());
  expect(endereco()).toBe("/");
});

it("desistir da cópia volta para “Começar de”, e daí uma etapa por vez", async () => {
  await act(() => router.back());
  expect(endereco()).toBe("/criar");
  expect(screen.getByLabelText("Começar de")).toBeOnTheScreen();
  await act(() => router.back());
  expect(endereco()).toBe("/criar");
  expect(screen.getByLabelText(/^Nome/).props.value).toBe("Minha");
  await act(() => router.back());
  expect(endereco()).toBe("/");
});

it("a lista de prontas aberta pelo endereço também leva à quadra", async () => {
  await act(() => screen.unmount());
  pagina = await renderRouter("./app", { initialUrl: "/criar/copiar" });
  await tocar(/^Diagonal/);
  expect(endereco()).toBe("/criar/quadra");
});
