import AsyncStorage from "@react-native-async-storage/async-storage";
import { lerTatica } from "@/dominio/tatica/lerTatica";
import type { Tatica } from "@/dominio/tatica/tatica";
import { guardar } from "./memoria";

/** Uma chave por tática: uma danificada não leva as outras junto. */
const PREFIXO = "prancheta:tatica:";

export type Guardadas = {
  /** Da mais nova para a mais antiga. */
  taticas: Tatica[];
  /** As que estão no aparelho mas não passam na conferência. Ficam lá, sem ser apagadas. */
  danificadas: string[];
};

/** O que a tela precisa de quem guarda táticas. O banco entra no lugar do aparelho por aqui. */
export type RepositorioDeTaticas = {
  /** Falha quando não dá para ler nada, para ninguém confundir com "nenhuma tática". */
  ler: () => Promise<Guardadas>;
  /** Diz se guardou. */
  guardar: (tatica: Tatica) => Promise<boolean>;
};

export const taticasNoAparelho: RepositorioDeTaticas = {
  async ler() {
    const chaves = (await AsyncStorage.getAllKeys()).filter((chave) => chave.startsWith(PREFIXO));
    // O id começa pela hora em que nasceu: a ordem das chaves é a de criação.
    const guardadas = await AsyncStorage.multiGet([...chaves].sort().reverse());
    const taticas: Tatica[] = [];
    const danificadas: string[] = [];
    for (const [chave, valor] of guardadas) {
      const id = chave.slice(PREFIXO.length);
      const tatica = conferir(valor, id);
      if (tatica) taticas.push(tatica);
      else danificadas.push(id);
    }
    return { taticas, danificadas };
  },

  async guardar(tatica) {
    const valor = JSON.stringify(tatica);
    // O que não se consegue ler de volta não conta como guardado.
    return conferir(valor, tatica.id) !== null && (await guardar(PREFIXO + tatica.id, valor));
  },
};

/** Id para uma tática nova, único mesmo com duas criadas no mesmo instante em aparelhos diferentes. */
export function sortearId(): string {
  const acaso = Math.floor(Math.random() * 36 ** 6);
  return `${Date.now().toString(36)}-${acaso.toString(36).padStart(6, "0")}`;
}

function conferir(valor: string | null, id: string): Tatica | null {
  try {
    const tatica = lerTatica(JSON.parse(valor ?? ""));
    return tatica.id === id ? tatica : null;
  } catch {
    return null;
  }
}
