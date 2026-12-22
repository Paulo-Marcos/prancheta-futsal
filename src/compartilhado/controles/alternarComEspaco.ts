import { Platform, type KeyDownEvent } from "react-native";

/**
 * Espaço é a tecla de ligar e desligar, mas no navegador o Pressable só o atende em botão. Nos
 * aparelhos o sistema já transforma a tecla em toque, e atender aqui alternaria duas vezes.
 */
export function alternarComEspaco(alternar: () => void) {
  return (evento: KeyDownEvent) => {
    const { key, repeat } = evento.nativeEvent;
    if (Platform.OS !== "web" || key !== " ") return;
    evento.preventDefault();
    if (!repeat) alternar();
  };
}
