import { Platform } from "react-native";
import { ligado } from "./semInternet.json";

/** Pasta em que o site mora. O Expo preenche com o `baseUrl` do app.json ao exportar. */
const BASE = process.env.EXPO_BASE_URL ?? "";

/**
 * Guarda o app no navegador para abrir sem internet, com `public/sw.js`. Espera a página terminar
 * de carregar, para não disputar a rede com ela.
 *
 * A chave é `semInternet.json`: desligada, a exportação também apaga o que os aparelhos guardaram.
 */
export function ligarSemInternet(): void {
  // Em desenvolvimento não há versão exportada para guardar.
  if (!ligado || Platform.OS !== "web" || __DEV__) return;
  if (document.readyState === "complete") void registrar();
  else window.addEventListener("load", () => void registrar(), { once: true });
}

/** Navegador antigo, modo privado ou sem espaço: o app segue como sempre, só que com internet. */
async function registrar(): Promise<void> {
  try {
    await navigator.serviceWorker.register(`${BASE}/sw.js`);
  } catch {
    // Não há o que a pessoa possa fazer, então não há o que dizer a ela.
  }
}
