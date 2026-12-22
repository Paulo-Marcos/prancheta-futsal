import AsyncStorage from "@react-native-async-storage/async-storage";
import { ehDeVersaoFutura, ehTipo, lerTatica } from "@/dominio/tatica/lerTatica";
import { limparTatica } from "@/dominio/tatica/limparTatica";
import type { Tatica } from "@/dominio/tatica/tatica";
import { limparLinha } from "@/dominio/tatica/textos";
import { chaveDoTipo } from "@/dominio/tatica/tipos";
import { guardarOuFalhar } from "./memoria";

/** Uma chave por tática: uma danificada não leva as outras junto. */
const PREFIXO = "prancheta:tatica:";
/** Também um por chave: criar um tipo nunca regrava os outros. */
const PREFIXO_DO_TIPO = "prancheta:tipo:";

export type Guardadas = {
  /** Da mais nova para a mais antiga. */
  taticas: Tatica[];
  /** As que estão no aparelho mas não passam na conferência. Ficam lá, sem ser apagadas. */
  danificadas: string[];
  /** As que um app mais novo gravou. Também ficam lá. */
  futuras: string[];
  /** Os tipos que a pessoa criou, usados ou não. */
  tipos: string[];
};

/** O que a tela precisa de quem guarda táticas. O banco entra no lugar do aparelho por aqui. */
export type RepositorioDeTaticas = {
  /** Falha quando não dá para ler nada, para ninguém confundir com "nenhuma tática". */
  ler: () => Promise<Guardadas>;
  /** Diz se guardou. Só falha quando falta espaço, para a tela poder dizer isso. */
  guardar: (tatica: Tatica) => Promise<boolean>;
  /** Como `guardar`. */
  guardarTipo: (tipo: string) => Promise<boolean>;
};

export const taticasNoAparelho: RepositorioDeTaticas = {
  async ler() {
    const todas = await AsyncStorage.getAllKeys();
    const chaves = todas.filter((chave) => chave.startsWith(PREFIXO));
    // O id começa pela hora em que nasceu: a ordem das chaves é a de criação.
    const guardadas = await AsyncStorage.multiGet([...chaves].sort().reverse());
    const taticas: Tatica[] = [];
    const danificadas: string[] = [];
    const futuras: string[] = [];
    for (const [chave, valor] of guardadas) {
      const id = chave.slice(PREFIXO.length);
      const lida = lerJson(valor);
      const tatica = conferir(lida, id);
      if (tatica) taticas.push(tatica);
      else if (ehDeVersaoFutura(lida)) futuras.push(id);
      else danificadas.push(id);
    }
    const tipos = (
      await AsyncStorage.multiGet(todas.filter((chave) => chave.startsWith(PREFIXO_DO_TIPO)))
    ).flatMap(([, tipo]) => (ehTipo(tipo) ? [tipo] : []));
    return { taticas, danificadas, futuras, tipos };
  },

  async guardar(tatica) {
    const valor = JSON.stringify(limparTatica(tatica));
    // O que não se consegue ler de volta não conta como guardado.
    if (conferir(lerJson(valor), tatica.id) === null) return false;
    const guardou = await guardarOuFalhar(PREFIXO + tatica.id, valor);
    if (guardou) pedirPermanencia();
    return guardou;
  },

  async guardarTipo(tipo) {
    const limpo = limparLinha(tipo);
    return ehTipo(limpo) && guardarOuFalhar(PREFIXO_DO_TIPO + chaveDoTipo(limpo), limpo);
  },
};

/** Sem este pedido, o navegador pode apagar as táticas quando o aparelho fica sem espaço. */
function pedirPermanencia() {
  if (typeof navigator === "undefined") return;
  void navigator.storage?.persist?.().catch(() => false);
}

/** Id para uma tática nova, único mesmo com duas criadas no mesmo instante em aparelhos diferentes. */
export function sortearId(): string {
  const acaso = Math.floor(Math.random() * 36 ** 6);
  return `${Date.now().toString(36)}-${acaso.toString(36).padStart(6, "0")}`;
}

function lerJson(valor: string | null): unknown {
  try {
    return JSON.parse(valor ?? "");
  } catch {
    return null;
  }
}

function conferir(valor: unknown, id: string): Tatica | null {
  try {
    const tatica = lerTatica(valor);
    return tatica.id === id ? tatica : null;
  } catch {
    return null;
  }
}
