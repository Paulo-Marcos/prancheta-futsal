// O Reanimated só publica o tipo deste matcher na versão nativa, que o TypeScript não resolve aqui.
declare namespace jest {
  interface Matchers<R> {
    toHaveAnimatedStyle(estilo: Record<string, unknown>): R;
  }
}
