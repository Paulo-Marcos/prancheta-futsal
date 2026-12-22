import { fireEvent, render, screen } from "@testing-library/react-native";
import { AreaDeToque } from "./AreaDeToque";

const aoTocar = jest.fn();
const aoMirar = jest.fn();
beforeEach(async () => {
  jest.clearAllMocks();
  await render(
    <AreaDeToque larguraEmPixels={224} aoTocar={aoTocar} inicioDaMira={[7, 4]} aoMirar={aoMirar} />,
  );
});

const mira = () => screen.getByRole("slider", { name: "Mira" });
const visivel = () => screen.container.queryAll((no) => no.type === "RNSVGCircle").length > 0;
const teclar = (key: string, repeat = false) =>
  fireEvent(mira(), "keyDown", { nativeEvent: { key, repeat }, preventDefault: jest.fn() });

it("aparece no foco, onde a pessoa está, e diz o lugar", async () => {
  expect(visivel()).toBe(false);
  await fireEvent(mira(), "focus");
  expect(visivel()).toBe(true);
  expect(aoMirar).toHaveBeenLastCalledWith(true);
  expect(mira()).toHaveAccessibilityValue({
    text: "Na área, 1,5 m à esquerda do gol, a 4 m da linha de fundo",
  });
});

it("anda meio metro por seta, conta o novo lugar e responde com Enter", async () => {
  await fireEvent(mira(), "focus");
  await teclar("ArrowRight");
  await teclar("ArrowDown");
  await teclar("ArrowDown");
  await teclar("ArrowLeft");
  await teclar("ArrowUp");
  expect(mira()).toHaveAccessibilityValue({
    text: "Na área, 1,5 m à esquerda do gol, a 4,5 m da linha de fundo",
  });
  await teclar("Enter");
  expect(aoTocar).toHaveBeenCalledWith([7, 4.5]);
});

it.each([
  ["pela esquerda nem por cima", ["ArrowLeft", "ArrowUp"], [0, 0]],
  ["pela direita nem por baixo", ["ArrowRight", "ArrowDown"], [20, 20]],
])("não sai da quadra %s", async (_, teclas, canto) => {
  await fireEvent(mira(), "focus");
  for (const tecla of teclas) for (let i = 0; i < 40; i++) await teclar(tecla);
  await teclar("Enter");
  expect(aoTocar).toHaveBeenCalledWith(canto);
});

it("não responde com o Enter que ainda está apertado do passo anterior", async () => {
  await fireEvent(mira(), "focus");
  await teclar("Enter", true);
  expect(aoTocar).not.toHaveBeenCalled();
});

it("não aparece para quem toca, embora o toque também dê foco", async () => {
  const toque = { nativeEvent: { locationX: 0, locationY: 0, pageX: 0, pageY: 0 } };
  await fireEvent(mira(), "responderGrant", toque);
  await fireEvent(mira(), "focus");
  expect(visivel()).toBe(false);
});

it("some quando o foco sai, e volta de onde a pessoa está", async () => {
  await fireEvent(mira(), "focus");
  await teclar("ArrowRight");
  await fireEvent(mira(), "blur");
  expect(visivel()).toBe(false);
  expect(aoMirar).toHaveBeenLastCalledWith(false);
  await fireEvent(mira(), "focus");
  await teclar("Enter");
  expect(aoTocar).toHaveBeenCalledWith([7, 4]);
});
