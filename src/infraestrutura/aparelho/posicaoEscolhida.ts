import AsyncStorage from "@react-native-async-storage/async-storage";
import { ehPosicao, type Posicao } from "@/dominio/jogada/jogada";

const CHAVE = "prancheta:posicao";

/** Posição guardada neste aparelho, ou nulo se nunca escolheu ou se o aparelho não deixa ler. */
export async function lerPosicaoEscolhida(): Promise<Posicao | null> {
  try {
    const guardada = await AsyncStorage.getItem(CHAVE);
    return guardada && ehPosicao(guardada) ? guardada : null;
  } catch {
    return null;
  }
}

/** Não conseguir guardar só custa escolher de novo na próxima vez; não interrompe o estudo. */
export async function guardarPosicaoEscolhida(posicao: Posicao): Promise<void> {
  try {
    await AsyncStorage.setItem(CHAVE, posicao);
  } catch {
    // Navegação privada pode recusar a gravação.
  }
}
