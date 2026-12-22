import { Platform } from "react-native";

/**
 * Para o `onLayout` de um formulário que rola. Quando o teclado encolhe a página, o campo em que a
 * pessoa escreve pode ficar para baixo da dobra: isto o traz de volta. No app instalado pela loja, o
 * sistema já faz isso.
 */
export function mostrarQuemTemFoco() {
  if (Platform.OS === "web") document.activeElement?.scrollIntoView({ block: "nearest" });
}
