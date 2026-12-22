import { Platform, Share } from "react-native";

/** Onde o app está publicado. É para lá que vai quem recebe um link do app instalado pela loja. */
const SITE = "https://paulo-marcos.github.io/prancheta-futsal";

/** O endereço inteiro, para abrir de qualquer conversa. No navegador, é o do site aberto agora. */
export function enderecoCompleto(caminho: string): string {
  if (Platform.OS !== "web") return SITE + caminho;
  return window.location.origin + (process.env.EXPO_BASE_URL ?? "") + caminho;
}

/** Há navegador de computador sem a folha de envio do sistema. */
export function podeEnviar(): boolean {
  return Platform.OS !== "web" || typeof navigator.share === "function";
}

/** Fora do navegador, quem copia é a própria folha de envio do sistema. */
export function podeCopiar(): boolean {
  return Platform.OS === "web";
}

/** Abre a folha de envio do sistema. Diz se abriu: fechá-la sem enviar não é falha. */
export async function enviar(titulo: string, endereco: string): Promise<boolean> {
  // No Android só o texto segue adiante, então o endereço vai dentro dele.
  const message = Platform.OS === "android" ? `${titulo}\n${endereco}` : titulo;
  try {
    await Share.share({ title: titulo, message, url: endereco });
    return true;
  } catch (erro) {
    return erro instanceof Error && erro.name === "AbortError";
  }
}

/** Diz se copiou. Navegador dentro de outro aplicativo costuma recusar. */
export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}
