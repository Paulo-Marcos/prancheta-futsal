import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { cloneElement, type ReactElement } from "react";
import { criarTatica } from "@/dominio/tatica/criar";
import type { Tatica } from "@/dominio/tatica/tatica";
import { colocarAtividade, colocarTaticas } from "@/dominio/treino/roteiro";
import { criarTreino, type Treino } from "@/dominio/treino/treino";

/** Ajudantes de quem testa o calendário como a pessoa o usa. */

/** Para onde a pessoa foi, e o que `usePreventRemove` recebeu por último. */
export const rotas = { navegar: jest.fn(), dismissTo: jest.fn(), soltar: jest.fn() };
export const saida = { segura: false, tentar: jest.fn(), repetir: jest.fn() };

type LinkProps = { href: unknown; children: ReactElement<{ onPress?: () => void }> };

/** O bastante do expo-router. Usado em `jest.mock`. */
export const simularRotas = () => ({
  Link: ({ href, children }: LinkProps) =>
    cloneElement(children, { onPress: () => rotas.navegar(href) }),
  router: { dismissTo: rotas.dismissTo, canGoBack: () => true },
  useFocusEffect: (efeito: () => void) => jest.requireActual("react").useEffect(efeito, [efeito]),
  usePreventRemove(segura: boolean, tentar: jest.Mock) {
    saida.segura = segura;
    saida.tentar = tentar;
    return rotas.soltar;
  },
});

const nova = (id: string, nome: string): Tatica =>
  criarTatica({ id, nome, tipo: "Rotação", formacao: "3-1" });
const RODA = nova("roda", "Roda");
const [principal] = RODA.variantes;

/** "Roda" tem duas variantes; "Canto", uma. */
export const TATICAS: readonly Tatica[] = [
  { ...RODA, variantes: [principal, { ...principal, id: "variante-2", nome: "Na ala" }] },
  nova("canto", "Canto"),
];

/** Aquecimento, Roda na ala e Canto: 45 minutos de um treino de 90, na terça, 22. */
export const TREINO: Treino = {
  ...criarTreino({ id: "t1", dia: "2026-12-22" }),
  foco: "Bola parada",
  local: "Ginásio do bairro",
  roteiro: colocarTaticas(colocarAtividade([], { nome: "Aquecimento", minutos: 15 }), [
    { tatica: TATICAS[0]!, variante: TATICAS[0]!.variantes[1]! },
    { tatica: TATICAS[1]!, variante: TATICAS[1]!.variantes[0] },
  ]),
};

export const botao = (name: string | RegExp) => screen.getByRole("button", { name });
export const tocar = (name: string | RegExp) => userEvent.setup().press(botao(name));
export const escrever = (nome: string | RegExp, texto: string) =>
  fireEvent.changeText(screen.getByLabelText(nome), texto);
export const tentarSair = () => act(() => saida.tentar({ repeat: saida.repetir }));

/** Aperta uma tecla, e diz se impediu o navegador de rolar com ela. */
export async function teclar(alvo: Parameters<typeof fireEvent>[0], key: string) {
  const preventDefault = jest.fn();
  await fireEvent(alvo, "keyDown", { nativeEvent: { key }, preventDefault });
  return preventDefault.mock.calls.length > 0;
}
