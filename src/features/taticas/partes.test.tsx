import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, screen } from "@testing-library/react-native";
import { moverPeca } from "@/dominio/jogada/edicao";
import type { Parte } from "@/dominio/quadra/medidas";
import { criarTatica } from "@/dominio/tatica/criar";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TelaRecebida } from "./compartilhar/TelaRecebida";
import {
  abrir,
  irParaTreinar,
  medirQuadra,
  respirar,
  responder,
  seguir,
  tocar,
  tocarNaQuadra,
} from "./telaDeTeste";

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn(), canGoBack: () => true },
  useCanGoBack: () => true,
  usePreventRemove: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

const VISTAS: Record<Exclude<Parte, "ataque">, string> = {
  defesa: "-1.2 18.4 22.4 23.6",
  inteira: "-1.2 -2 22.4 44",
};

/** Um passo: a ala esquerda sobe 4 m. O outro, 1 m, que ainda é ficar parado. */
function comPassos(parte: Parte): Tatica {
  const tatica = criarTatica({ id: "a", nome: "A", tipo: "Marcação", parte, formacao: "3-1" });
  const [variante] = tatica.variantes;
  const passo = { texto: "", movimentos: {}, bola: variante.desenho.inicio.bola };
  let desenho = { ...variante.desenho, passos: [passo, passo] };
  const [x, y] = desenho.inicio.pecas.E!;
  desenho = moverPeca(desenho, 1, "E", [x, y - 4]);
  desenho = moverPeca(desenho, 2, "E", [x, y - 5]);
  return { ...tatica, variantes: [{ ...variante, desenho }] };
}

const vistas = () =>
  screen.container
    .queryAll((no) => no.type === "RNSVGSvgView")
    .map(({ props }) => [props.minX, props.minY, props.vbWidth, props.vbHeight].join(" "));

describe.each(["defesa", "inteira"] as const)("na parte %s", (parte) => {
  const tatica = comPassos(parte);
  const [x, y] = tatica.variantes[0].desenho.inicio.pecas.E!;
  // A ajudante toca contando a partir do alto do ataque.
  const desvio = parte === "defesa" ? 20.4 : 0;

  it("Aprender e a recebida mostram o mesmo recorte", async () => {
    await abrir(tatica);
    expect(vistas()).toContain(VISTAS[parte]);
    await tocar("Ver o primeiro passo");
    expect(screen.getByText("Passo 1 de 2")).toBeOnTheScreen();
    await render(<TelaRecebida tatica={tatica} aoGuardar={jest.fn()} />);
    await medirQuadra();
    expect(vistas()).toContain(VISTAS[parte]);
  });

  it("Treinar mede o toque em metros da quadra", async () => {
    await abrir(tatica);
    await irParaTreinar();
    await responder(x + 1.6, y - 4 - desvio);
    expect(screen.getByText("Certo, a 1,6 m do combinado")).toBeOnTheScreen();
  });

  it("“Fico parado” aceita quem anda menos de 2 m, e só ele", async () => {
    await abrir(tatica);
    await irParaTreinar();
    await tocar("Fico parado");
    expect(screen.getByText(/^A 4 m do combinado/)).toBeOnTheScreen();
    await respirar();
    await seguir();
    await tocar("Fico parado");
    expect(screen.getByText(/^Certo/)).toBeOnTheScreen();
  });

  it("o toque longe diz quantos metros faltaram", async () => {
    await abrir(tatica);
    await irParaTreinar();
    await tocarNaQuadra(x + 5, y - 4 - desvio);
    expect(screen.getByText("A 5 m do combinado")).toBeOnTheScreen();
  });
});
