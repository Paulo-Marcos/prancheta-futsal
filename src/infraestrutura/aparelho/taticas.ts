import AsyncStorage from "@react-native-async-storage/async-storage";
import { ehDeVersaoFutura, ehTipo, lerTatica } from "@/dominio/tatica/lerTatica";
import { limparTatica } from "@/dominio/tatica/limparTatica";
import type { Tatica } from "@/dominio/tatica/tatica";
import { limparLinha } from "@/dominio/tatica/textos";
import { chaveDoTipo } from "@/dominio/tatica/tipos";
import type { Uso } from "@/dominio/treino/uso";
import { chavesDasMarcas } from "./marcas";
import { guardarOuFalhar } from "./memoria";
import { acharChaves, criarDeposito } from "./registros";
import { conferirUso } from "./treinos";

export { sortearId } from "./registros";

export const PREFIXO_DAS_TATICAS = "prancheta:tatica:";
const deposito = criarDeposito({
  prefixo: PREFIXO_DAS_TATICAS,
  ler: lerTatica,
  ehDeVersaoFutura,
  limpar: limparTatica,
});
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
  /**
   * Apaga de vez, com o que a pessoa marcou nela, só se nenhum treino a usa agora. Se usa, ou se não dá
   * para saber, não mexe em nada e diz qual dos dois.
   */
  apagar: (id: string) => Promise<"apagou" | "recusou" | Exclude<Uso, "nenhum">>;
};

export const taticasNoAparelho: RepositorioDeTaticas = {
  async ler() {
    const { bons, danificados, futuros } = await deposito.ler();
    const tipos = await AsyncStorage.multiGet(await acharChaves(PREFIXO_DO_TIPO));
    return {
      taticas: bons,
      danificadas: danificados,
      futuras: futuros,
      tipos: tipos.flatMap(([, tipo]) => (ehTipo(tipo) ? [tipo] : [])),
    };
  },

  guardar: deposito.guardar,

  async guardarTipo(tipo) {
    const limpo = limparLinha(tipo);
    return ehTipo(limpo) && guardarOuFalhar(PREFIXO_DO_TIPO + chaveDoTipo(limpo), limpo);
  },

  async apagar(id) {
    const uso = await conferirUso(id);
    if (uso !== "nenhum") return uso;
    try {
      await AsyncStorage.removeItem(PREFIXO_DAS_TATICAS + id);
    } catch {
      return "recusou";
    }
    // Só depois dela: se a tática não sai, as marcas ficam. A que sobrar sozinha não aparece em lugar
    // nenhum, e não faz a tela dizer que não apagou.
    await Promise.allSettled(chavesDasMarcas(id).map((chave) => AsyncStorage.removeItem(chave)));
    return "apagou";
  },
};
