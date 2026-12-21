import AsyncStorage from "@react-native-async-storage/async-storage";

/** O que se guardou neste aparelho, ou nulo se nada ou se o aparelho não deixa ler. */
export async function ler(chave: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(chave);
  } catch {
    return null;
  }
}

/** Não conseguir guardar só custa escolher de novo na próxima vez; não interrompe o estudo. */
export async function guardar(chave: string, valor: string): Promise<void> {
  try {
    await AsyncStorage.setItem(chave, valor);
  } catch {
    // Navegação privada pode recusar a gravação.
  }
}
