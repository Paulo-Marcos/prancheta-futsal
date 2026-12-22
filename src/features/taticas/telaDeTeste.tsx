import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import type { Component } from "react";
import { StyleSheet, View } from "react-native";
import { getAnimatedStyle } from "react-native-reanimated";
import { ECO_EM_MS } from "@/compartilhado/controles/useEcoDoToque";
import { DURACAO_DO_PASSO } from "./useReproducao";
import { TATICA } from "./taticaDeTeste";
import { TelaDaTatica } from "./TelaDaTatica";

/** Ajudantes de quem testa a tela inteira, como a pessoa a usa. Pedem relógio falso. */
const pessoa = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

export const botao = (name: string | RegExp) => screen.getByRole("button", { name });
export const opcao = (name: string | RegExp) => screen.getByRole("radio", { name });
export const apertar = (alvo: Parameters<ReturnType<typeof pessoa>["press"]>[0]) =>
  pessoa().press(alvo);
export const tocar = (name: string | RegExp) => apertar(botao(name));

/** Aperta uma tecla no elemento, como quem não usa o dedo. A tela percebe que é teclado. */
export async function teclar(alvo: Parameters<typeof fireEvent>[0], key: string) {
  const evento = { nativeEvent: { key }, preventDefault: jest.fn() };
  await fireEvent(alvo, "keyDownCapture", evento);
  await fireEvent(alvo, "keyDown", evento);
}

/**
 * O nome de quem recebeu o foco por último. Nulo se ninguém recebeu, ou se quem recebeu já saiu da
 * tela: aí, no navegador, o foco cai na página.
 */
export function emFoco(): string | null {
  const ultimo = jest.mocked(View.prototype.focus).mock.contexts.at(-1) as Component | undefined;
  const dono = ultimo?.props as { onFocus?: unknown } | undefined;
  const [no] = screen.container.queryAll((este) => !!dono && este.props.onFocus === dono.onFocus);
  if (!no) return null;
  const texto = no.queryAll((filho) => filho.type === "Text").flatMap((filho) => filho.children);
  return no.props.accessibilityLabel ?? no.props["aria-label"] ?? texto.join("");
}

export async function esperar(ms: number) {
  await act(() => jest.advanceTimersByTime(ms));
}
/** Uma pessoa não toca duas vezes em menos disto sem querer. */
export const respirar = () => esperar(500);
/** Com o relógio de verdade: o painel que acabou de abrir ainda não ouve o toque. */
export const esperarOPainelOuvir = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, ECO_EM_MS + 20)));
export const verAnimacao = () => esperar(DURACAO_DO_PASSO + 100);

export async function abrir(tatica = TATICA, editavel = false) {
  await render(<TelaDaTatica tatica={tatica} editavel={editavel} />);
  await medirQuadra();
}

export async function abrirTreino() {
  await abrir();
  await irParaTreinar();
}

export async function irParaTreinar() {
  await tocar("Treinar");
  await respirar();
}

export async function abrirOpcoes() {
  await tocar(/^Opções/);
  await respirar();
}
export async function fecharOpcoes() {
  await tocar("Fechar");
  await respirar();
}
/** Escolhe uma posição ou uma variante no painel lateral e volta à tela. */
export async function escolher(...nomes: (string | RegExp)[]) {
  await abrirOpcoes();
  for (const nome of nomes) await apertar(opcao(nome));
  await fecharOpcoes();
}

/** O espaço da quadra. Sem dizer, 22,4 m de quadra em 224 px: 10 px por metro. */
export async function medirQuadra(width = 224, height = 240) {
  await fireEvent(screen.getByTestId("entorno"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width, height } },
  });
}

const largura = () => StyleSheet.flatten(screen.getByTestId("quadra").props.style).width as number;
export const larguraDaQuadra = () => Math.round(largura());

/** Toca na quadra, em metros. O dedo pode sair do lugar antes de soltar. */
export async function tocarNaQuadra(x: number, y: number, arrasto = 0) {
  const area = screen.getByTestId("area-de-toque");
  const ehVista = ({ type }: { type: string }) => type === "RNSVGSvgView";
  const { minX, minY, vbWidth } = screen.getByTestId("quadra").queryAll(ehVista)[0]!.props;
  const pixelsPorMetro = largura() / vbWidth;
  const [locationX, locationY] = [(x - minX) * pixelsPorMetro, (y - minY) * pixelsPorMetro];
  const evento = (desvio: number) => ({
    nativeEvent: {
      locationX,
      locationY: locationY + desvio,
      pageX: locationX,
      pageY: locationY + desvio,
    },
  });
  await fireEvent(area, "responderGrant", evento(0));
  await fireEvent(area, "responderRelease", evento(arrasto));
}

/** Responde e espera, como quem lê o resultado antes de seguir. */
export async function responder(x: number, y: number) {
  await tocarNaQuadra(x, y);
  await respirar();
}
export async function seguir(nome = "Continuar") {
  await tocar(nome);
  await respirar();
}

/** A peça da ala esquerda, que é quem corre na tática de teste. */
export const pecaE = () =>
  screen.container
    .queryAll(
      (no) =>
        no.type === "View" &&
        no
          .queryAll((filho) => filho.type === "RNSVGTSpan")
          .map((letra) => letra.props.content)
          .join("") === "E",
    )
    .at(-1);

/** Em metros, para medir quanto a peça andou. O tipo da versão web diz que a função não recebe nada. */
export function lugarDaPecaE() {
  const ler = getAnimatedStyle as unknown as (peca: unknown) => ReturnType<typeof emMetros>;
  const [x, y] = ler(pecaE()).transform;
  return { x: x!.translateX! / 10, y: y!.translateY! / 10 };
}

/** Onde fica o quadro de 3,2 m da peça, com a quadra a 10 px por metro. */
export const emMetros = (x: number, y: number) => ({
  transform: [{ translateX: (x + 1.2 - 1.6) * 10 }, { translateY: (y + 2 - 1.6) * 10 }],
});
