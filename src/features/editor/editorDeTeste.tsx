import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { Profiler } from "react";
import { getAnimatedStyle } from "react-native-reanimated";
import type { Desenho, Peca } from "@/dominio/jogada/jogada";
import type { Ponto } from "@/dominio/quadra/medidas";
import type { Tatica } from "@/dominio/tatica/tatica";
import { saida } from "./rotasDeTeste";
import { TelaDoEditor } from "./TelaDoEditor";

/** Ajudantes de quem testa o editor inteiro, como a pessoa o usa. A quadra tem 10 px por metro. */

/** Dois passos e sem marcadores: E corre 4 m com a bola, depois passa para P. */
export const TATICA: Tatica = {
  id: "roda",
  nome: "Roda",
  tipo: "Rotação",
  sistema: "3-1",
  capa: { passo: 1, canto: [-1.2, 3.25] },
  variantes: [
    {
      id: "variante-1",
      nome: "Principal",
      quandoUsar: "",
      desenho: {
        versao: 1,
        inicio: { pecas: { F: [10, 17], D: [16, 14], E: [4, 14], P: [10, 5] }, bola: "E" },
        passos: [
          { texto: "E conduz.", movimentos: { E: { ate: [4, 10] } }, bola: "E" },
          { texto: "E passa.", movimentos: {}, bola: "P" },
        ],
      },
    },
  ],
};

export const aoSalvar = jest.fn<Promise<boolean>, [Tatica]>();
export const aoConcluir = jest.fn();
/** Quantas vezes o React desenhou a tela. */
export const aoDesenhar = jest.fn();

/** O espaço que dá 10 px por metro no ataque e na defesa, e o que dá na quadra inteira. */
const MEIA = { width: 224, height: 236 };
export const TODA = { width: 234, height: 446 };

export async function abrirEditor(tatica = TATICA, nova = false, espaco = MEIA) {
  await render(
    <Profiler id="editor" onRender={aoDesenhar}>
      <TelaDoEditor tatica={tatica} nova={nova} aoSalvar={aoSalvar} aoConcluir={aoConcluir} />
    </Profiler>,
  );
  await fireEvent(screen.getByTestId("entorno"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, ...espaco } },
  });
}

export const botao = (name: string | RegExp) => screen.getByRole("button", { name });
export const chave = (name: string) => screen.getByRole("switch", { name });
export const campo = (nome: string | RegExp) => screen.getByLabelText(nome);
export const apertar = (alvo: ReturnType<typeof botao>) => userEvent.setup().press(alvo);
export const tocar = (name: string | RegExp) => apertar(botao(name));
export const escrever = (nome: string | RegExp, texto: string) =>
  fireEvent.changeText(campo(nome), texto);

/** Do ponto da quadra para os pixels, pelo recorte que está na tela. */
function px([x, y]: Ponto): Ponto {
  const ehVista = ({ type }: { type: string }) => type === "RNSVGSvgView";
  const { minX, minY } = screen.getByTestId("quadra").queryAll(ehVista)[0]!.props;
  return [(x - minX) * 10, (y - minY) * 10];
}
const toque = (de: Ponto, ate: Ponto, identifier = "0") => ({
  nativeEvent: {
    identifier,
    locationX: px(de)[0],
    locationY: px(de)[1],
    pageX: px(ate)[0],
    pageY: px(ate)[1],
  },
});

const area = () => screen.getByTestId("area-de-arrasto");
export const encostar = (de: Ponto) => fireEvent(area(), "responderGrant", toque(de, de));
export const levar = (de: Ponto, ate: Ponto, dedo?: string) =>
  fireEvent(area(), "responderMove", toque(de, ate, dedo));
export const levantar = (de: Ponto, ate: Ponto) =>
  fireEvent(area(), "responderRelease", toque(de, ate));
export async function soltar(de: Ponto, ate: Ponto) {
  await levantar(de, ate);
  await proximoQuadro();
}
export const interromper = (de: Ponto) => fireEvent(area(), "responderTerminate", toque(de, de));

/** O transform segue o desenho novo no quadro seguinte. */
const proximoQuadro = () => act(() => new Promise((resolve) => setTimeout(resolve, 32)));

export async function arrastar(de: Ponto, ate: Ponto) {
  await encostar(de);
  await levar(de, ate);
  await soltar(de, ate);
}
export async function tocarNaPeca(ponto: Ponto) {
  await encostar(ponto);
  await soltar(ponto, ponto);
}
/** Abre "Quem recebe?" e toca num ponto. */
export async function darABola(ponto: Ponto) {
  await tocar("Dar a bola");
  await tocarNaQuadra(ponto);
}
/** Com "Quem recebe?" aberto. */
export async function tocarNaQuadra(ponto: Ponto) {
  const alvo = screen.getByTestId("area-de-toque");
  await fireEvent(alvo, "responderGrant", toque(ponto, ponto));
  await fireEvent(alvo, "responderRelease", toque(ponto, ponto));
  await proximoQuadro();
}

export async function teclar(alvo: ReturnType<typeof botao>, ...teclas: string[]) {
  for (const key of teclas) {
    const evento = { nativeEvent: { key }, preventDefault: jest.fn() };
    await fireEvent(alvo, "keyDownCapture", evento);
    await fireEvent(alvo, "keyDown", evento);
  }
  await proximoQuadro();
}

/** Aperta Espaço e devolve o que impede a página de rolar. */
export async function espaco(alvo: ReturnType<typeof botao>, repeat = false) {
  const preventDefault = jest.fn();
  await fireEvent(alvo, "keyDown", { nativeEvent: { key: " ", repeat }, preventDefault });
  return preventDefault;
}

export const camada = (peca: string) =>
  screen.getByTestId(`peca-${peca}`, { includeHiddenElements: true });

/** O Reanimated publica esta função com o tipo errado fora da versão nativa. */
const lerEstilo = getAnimatedStyle as unknown as (no: object) => { transform: object[] };

/** Onde a camada da peça está na tela. É o que a pessoa vê, não o que o texto diz. */
export function conferirLugar(peca: Peca | "bola" | "alca", [x, y]: Ponto) {
  const { transform } = lerEstilo(camada(peca));
  expect(transform).toEqual([
    { translateX: expect.closeTo((x + 1.2 - 1.6) * 10, 3) },
    { translateY: expect.closeTo((y + 2 - 1.6) * 10, 3) },
  ]);
}

/** Um botão que acabou de nascer ignora o toque por um instante: pode ser o eco do anterior. */
export const passarOEco = () => {
  const agora = Date.now();
  jest.spyOn(Date, "now").mockImplementation(() => agora + 1000);
};
/** Toque curto, sem o tempo que `userEvent` leva apertando. */
export const tocarDeRelance = (alvo: ReturnType<typeof botao>) => fireEvent.press(alvo);
export const tocarForaDaGaveta = () =>
  fireEvent(
    screen.getByTestId("fora-da-gaveta", { includeHiddenElements: true }),
    "responderRelease",
  );

export async function concluir(): Promise<Tatica> {
  await tocar("Concluir");
  return aoSalvar.mock.lastCall![0];
}
export async function gravado(variante = 0): Promise<Desenho> {
  return (await concluir()).variantes[variante]!.desenho;
}

export const tentarSair = () => act(() => saida.tentar({ repeat: saida.repetir }));
