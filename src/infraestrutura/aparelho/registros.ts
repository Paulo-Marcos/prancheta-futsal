import AsyncStorage from "@react-native-async-storage/async-storage";
import { guardarOuFalhar } from "./memoria";

/** O que havia no aparelho sob um prefixo, separado pelo que dá para fazer com cada um. */
export type Registros<T> = {
  bons: T[];
  /** Os que não passam na conferência. Ficam lá, sem ser apagados. */
  danificados: string[];
  /** Os que um app mais novo gravou. Também ficam lá. */
  futuros: string[];
};

/** O que está guardado não abre, e gravar por cima o apagaria. Tentar de novo não resolve. */
export class RegistroIlegivel extends Error {}

type Pedido<T> = {
  prefixo: string;
  /** Confere o que vem de fora, e falha se não servir. */
  ler: (valor: unknown) => T;
  ehDeVersaoFutura: (valor: unknown) => boolean;
  /** Tira dos textos, antes de guardar, o que não se vê e o que mexe na tela. */
  limpar: (registro: T) => T;
};

/**
 * Um tipo de coisa guardada no aparelho, uma chave para cada: uma danificada não leva as outras
 * junto.
 */
export function criarDeposito<T extends { id: string }>(pedido: Pedido<T>) {
  const { prefixo, ler, ehDeVersaoFutura, limpar } = pedido;

  function conferir(valor: unknown, id: string): T | null {
    try {
      const registro = ler(valor);
      return registro.id === id ? registro : null;
    } catch {
      return null;
    }
  }

  return {
    /** Falha quando não dá para ler nada, para ninguém confundir com "nenhum". Do mais novo ao mais antigo. */
    async ler(): Promise<Registros<T>> {
      const chaves = await acharChaves(prefixo);
      // O id começa pela hora em que nasceu: a ordem das chaves é a de criação.
      const guardados = await AsyncStorage.multiGet(chaves.sort().reverse());
      const registros: Registros<T> = { bons: [], danificados: [], futuros: [] };
      for (const [chave, valor] of guardados) {
        const id = chave.slice(prefixo.length);
        const lido = lerJson(valor);
        const bom = conferir(lido, id);
        if (bom) registros.bons.push(bom);
        else if (ehDeVersaoFutura(lido)) registros.futuros.push(id);
        else registros.danificados.push(id);
      }
      return registros;
    },

    /**
     * Diz se guardou, e falha só quando falta espaço. O que não se conseguiria ler de volta não
     * conta como guardado.
     */
    async guardar(registro: T): Promise<boolean> {
      const valor = JSON.stringify(limpar(registro));
      if (conferir(lerJson(valor), registro.id) === null) return false;
      const guardou = await guardarOuFalhar(prefixo + registro.id, valor);
      if (guardou) pedirPermanencia();
      return guardou;
    },
  };
}

export async function acharChaves(prefixo: string): Promise<string[]> {
  return (await AsyncStorage.getAllKeys()).filter((chave) => chave.startsWith(prefixo));
}

/** Id para um registro novo, único mesmo com dois criados no mesmo instante em aparelhos diferentes. */
export function sortearId(): string {
  const acaso = Math.floor(Math.random() * 36 ** 6);
  return `${Date.now().toString(36)}-${acaso.toString(36).padStart(6, "0")}`;
}

/** Sem este pedido, o navegador pode apagar tudo quando o aparelho fica sem espaço. */
function pedirPermanencia() {
  if (typeof navigator === "undefined") return;
  void navigator.storage?.persist?.().catch(() => false);
}

function lerJson(valor: string | null): unknown {
  try {
    return JSON.parse(valor ?? "");
  } catch {
    return null;
  }
}
