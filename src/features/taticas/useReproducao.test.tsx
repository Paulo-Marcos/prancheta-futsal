import { act, renderHook } from "@testing-library/react-native";
import {
  DURACAO_DO_DESLIZE,
  DURACAO_DO_PASSO,
  PAUSA_ENTRE_PASSOS,
  useReproducao,
} from "./useReproducao";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const abrir = async () => (await renderHook(() => useReproducao(3))).result;
const esperar = (ms: number) => act(() => jest.advanceTimersByTime(ms));

it("anima do fim do passo anterior até o fim do passo pedido", async () => {
  const controle = await abrir();
  await act(() => controle.current.irPara(1));
  await act(() => controle.current.mostrarPasso(2));
  expect(controle.current.passo).toBe(2);
  expect(controle.current.tempo.get()).toBe(1);
  await esperar(DURACAO_DO_PASSO / 2);
  expect(controle.current.tempo.get()).toBeGreaterThan(1);
  expect(controle.current.tempo.get()).toBeLessThan(2);
  await esperar(DURACAO_DO_PASSO);
  expect(controle.current.tempo.get()).toBe(2);
});

it("volta deslizando ao começo do passo para mostrá-lo de novo", async () => {
  const controle = await abrir();
  await act(() => controle.current.irPara(2));
  await act(() => controle.current.mostrarPasso(2));
  expect(controle.current.tempo.get()).toBe(2);
  await esperar(DURACAO_DO_DESLIZE / 2);
  expect(controle.current.tempo.get()).toBeGreaterThan(1);
  expect(controle.current.tempo.get()).toBeLessThan(2);
  await esperar(DURACAO_DO_DESLIZE / 2 + DURACAO_DO_PASSO + 50);
  expect(controle.current.tempo.get()).toBe(2);
});

it("desliza de um passo a outro, e para o que estava reproduzindo", async () => {
  const controle = await abrir();
  await act(() => controle.current.reproduzirTudo());
  await esperar(DURACAO_DO_PASSO + 100);
  await act(() => controle.current.deslizarAte(0));
  expect(controle.current.passo).toBe(0);
  expect(controle.current.tempo.get()).toBe(1);
  await esperar(DURACAO_DO_DESLIZE / 2);
  expect(controle.current.tempo.get()).toBeGreaterThan(0);
  await esperar(20_000);
  expect(controle.current.tempo.get()).toBe(0);
  expect(controle.current.passo).toBe(0);
});

it("leva mais tempo para voltar vários passos, para a peça não correr demais", async () => {
  const controle = await abrir();
  await act(() => controle.current.irPara(3));
  await act(() => controle.current.deslizarAte(0));
  await esperar(DURACAO_DO_DESLIZE);
  expect(controle.current.tempo.get()).toBeGreaterThan(1);
  await esperar(DURACAO_DO_DESLIZE);
  expect(controle.current.tempo.get()).toBe(0);
});

it("não passa do último passo", async () => {
  const controle = await abrir();
  await act(() => controle.current.irPara(3));
  await act(() => controle.current.avancar());
  expect(controle.current.passo).toBe(3);
});

it("reproduz tudo do fim: volta ao começo e mostra o primeiro passo inteiro antes do segundo", async () => {
  const controle = await abrir();
  await act(() => controle.current.irPara(3));
  await act(() => controle.current.reproduzirTudo());
  await esperar(DURACAO_DO_DESLIZE * Math.sqrt(3) + DURACAO_DO_PASSO + PAUSA_ENTRE_PASSOS / 2);
  expect(controle.current.passo).toBe(1);
  expect(controle.current.tempo.get()).toBe(1);
  await esperar(20_000);
  expect(controle.current.passo).toBe(3);
  expect(controle.current.tempo.get()).toBe(3);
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

describe("diz se toca sozinha", () => {
  /** Já no segundo passo, com as peças no meio do caminho. */
  async function tocar() {
    const controle = await abrir();
    await act(() => controle.current.reproduzirTudo());
    await esperar(DURACAO_DO_PASSO + PAUSA_ENTRE_PASSOS + DURACAO_DO_PASSO / 2);
    expect(controle.current.passo).toBe(2);
    expect(controle.current.tocando).toBe(true);
    return controle;
  }

  it("do começo até a última peça parar, e não só até o último passo", async () => {
    const controle = await abrir();
    expect(controle.current.tocando).toBe(false);
    await act(() => controle.current.reproduzirTudo());
    expect(controle.current.tocando).toBe(true);
    await esperar(2 * (DURACAO_DO_PASSO + PAUSA_ENTRE_PASSOS) + DURACAO_DO_PASSO - 50);
    expect(controle.current.passo).toBe(3);
    expect(controle.current.tocando).toBe(true);
    await esperar(100);
    expect(controle.current.tocando).toBe(false);
    expect(controle.current.tempo.get()).toBe(3);
  });

  it.each([
    ["avançar", 3, (c: ReturnType<typeof useReproducao>) => c.avancar()],
    ["voltar ou tocar numa barra", 1, (c: ReturnType<typeof useReproducao>) => c.deslizarAte(1)],
    ["trocar de desenho", 0, (c: ReturnType<typeof useReproducao>) => c.irPara(0)],
  ])("%s encerra", async (_, passo, agir) => {
    const controle = await tocar();
    await act(() => agir(controle.current));
    expect(controle.current.tocando).toBe(false);
    await esperar(20_000);
    expect(controle.current.passo).toBe(passo);
    expect(controle.current.tempo.get()).toBe(passo);
  });
});
