import { Platform } from "react-native";

/**
 * O navegador só busca o arquivo de um peso quando um texto o usa pela primeira vez, e até ele
 * chegar o texto aparece em outra fonte. Aqui todos os pesos chegam com a página.
 */
export function adiantarFontes(): void {
  if (Platform.OS !== "web") return;
  // Sem rede não há o que fazer: vale a fonte do sistema até a pessoa voltar.
  document.fonts?.forEach((fonte) => void fonte.load().catch(() => undefined));
}
