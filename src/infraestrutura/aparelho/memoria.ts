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
  try {
    await AsyncStorage.setItem(chave, valor);
    return true;
  } catch {
    // Navegação privada pode recusar a gravação.
    return false;
  }
}
