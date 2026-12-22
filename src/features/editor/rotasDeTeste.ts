/** O que `usePreventRemove` recebeu por último: se segura a saída, e o que faz quando segura. */
export const saida = { segura: false, tentar: jest.fn(), repetir: jest.fn(), soltar: jest.fn() };

/** Falso é outra tela por cima desta. */
export const tela = { emFoco: true };

/** O bastante do expo-router para as telas do editor. Usado em `jest.mock`. */
export const simularRotas = () => ({
  Link: ({ children }: { children: unknown }) => children,
  Redirect: jest.fn(() => null),
  router: { push: jest.fn() },
  useCanGoBack: () => true,
  useIsFocused: () => tela.emFoco,
  useFocusEffect: (efeito: () => void) => jest.requireActual("react").useEffect(efeito, [efeito]),
  usePreventRemove(segura: boolean, tentar: jest.Mock) {
    saida.segura = segura;
    saida.tentar = tentar;
    return saida.soltar;
  },
});
