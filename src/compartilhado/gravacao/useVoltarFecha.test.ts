import { renderHook } from "@testing-library/react-native";
import { Platform } from "react-native";
import { useSaidaProtegida } from "./useSaidaProtegida";
import { useVoltarFecha } from "./useVoltarFecha";

const mockAtras = { tem: true };
/** Se a saída está segura agora. */
const mockSaida = { segura: false };
const ouvintes = new Set<(evento: Event) => void>();
/** O que o expo-router inscreve enquanto segura a saída. */
const mockPerguntar = jest.fn();
jest.mock("expo-router", () => ({
  useCanGoBack: () => mockAtras.tem,
  usePreventRemove(segura: boolean) {
    jest.requireActual<typeof import("react")>("react").useEffect(() => {
      mockSaida.segura = segura;
      if (!segura) return;
      globalThis.window.addEventListener("beforeunload", mockPerguntar);
      return () => globalThis.window.removeEventListener("beforeunload", mockPerguntar);
    }, [segura]);
  },
}));

/** Se o navegador perguntaria: ele avisa cada um na ordem em que se inscreveu, até alguém parar. */
function recarregarPergunta() {
  let parou = false;
  const stopImmediatePropagation = () => void (parou = true);
  for (const ouvir of ouvintes) {
    ouvir({ stopImmediatePropagation } as unknown as Event);
    if (parou) return false;
    if (ouvir === mockPerguntar) return true;
  }
  return false;
}

beforeEach(() => {
  mockAtras.tem = true;
  ouvintes.clear();
  jest.replaceProperty(Platform, "OS", "web");
  Object.assign(window, {
    addEventListener: (_: string, ouvir: () => void) => ouvintes.add(ouvir),
    removeEventListener: (_: string, ouvir: () => void) => ouvintes.delete(ouvir),
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  Reflect.deleteProperty(window, "addEventListener");
  Reflect.deleteProperty(window, "removeEventListener");
});

describe("só uma folha aberta", () => {
  it("segura o voltar, sem perguntar a quem recarrega", async () => {
    const { rerender } = await renderHook(
      ({ aberta }: { aberta: boolean }) => useVoltarFecha(aberta, jest.fn()),
      { initialProps: { aberta: true } },
    );
    expect(mockSaida.segura).toBe(true);
    expect(recarregarPergunta()).toBe(false);
    await rerender({ aberta: false });
    expect(mockSaida.segura).toBe(false);
  });

  it("nem depois de salvar uma mudança com a folha ainda aberta", async () => {
    const { rerender } = await renderHook(
      ({ mudou }: { mudou: boolean }) => useSaidaProtegida(mudou, jest.fn()),
      { initialProps: { mudou: true } },
    );
    expect(recarregarPergunta()).toBe(true);
    await rerender({ mudou: false });
    expect(recarregarPergunta()).toBe(false);
  });

  it("quem chegou por um link não tem para onde voltar, e não é segurado", async () => {
    mockAtras.tem = false;
    await renderHook(() => useVoltarFecha(true, jest.fn()));
    expect(mockSaida.segura).toBe(false);
  });
});

describe("a saída do editor", () => {
  it.each([
    ["só uma etapa ou folha a fechar", false, true, true, false],
    ["mudança por salvar", true, true, true, true],
    ["mudança por salvar, vindo de um link", true, false, true, true],
    ["etapa a fechar, vindo de um link", false, false, false, false],
  ])("com %s", async (_, temMudanca, temTelaAtras, seguraria, perguntaria) => {
    mockAtras.tem = temTelaAtras;
    await renderHook(() => useSaidaProtegida(temMudanca, jest.fn()));
    expect(mockSaida.segura).toBe(seguraria);
    expect(recarregarPergunta()).toBe(perguntaria);
  });
});
