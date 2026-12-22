import AsyncStorage from "@react-native-async-storage/async-storage";

/** O que se guardou neste aparelho, ou nulo se nada ou se o aparelho não deixa ler. */
export async function ler(chave: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(chave);
  } catch {
    return null;
  }
}

/** Diz se guardou. Não conseguir só custa escolher de novo depois; não interrompe o estudo. */
export async function guardar(chave: string, valor: string): Promise<boolean> {
  return guardarOuFalhar(chave, valor).catch(() => false);
}

/** Diz se guardou, e falha quando falta espaço: isso a pessoa consegue resolver. */
export async function guardarOuFalhar(chave: string, valor: string): Promise<boolean> {
  try {
    await AsyncStorage.setItem(chave, valor);
    return true;
  } catch (erro) {
    if (faltaEspaco(erro)) throw erro;
    // Navegação privada pode recusar a gravação.
    return false;
  }
}

/** O segundo nome é o do Firefox. */
export function faltaEspaco(erro: unknown): boolean {
  const { name } = erro as Partial<Error>;
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED";
}
