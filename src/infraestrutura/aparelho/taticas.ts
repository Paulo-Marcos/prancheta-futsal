import AsyncStorage from "@react-native-async-storage/async-storage";
import { ehDeVersaoFutura, ehTipo, lerTatica } from "@/dominio/tatica/lerTatica";
import type { Tatica } from "@/dominio/tatica/tatica";
import { chaveDoTipo } from "@/dominio/tatica/tipos";
import { guardar } from "./memoria";
import { criarDeposito, acharChaves } from "./registros";

export { sortearId } from "./registros";

const deposito = criarDeposito("prancheta:tatica:", lerTatica, ehDeVersaoFutura);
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
  /** Diz se guardou. */
  guardar: (tatica: Tatica) => Promise<boolean>;
  /** Diz se guardou. */
  guardarTipo: (tipo: string) => Promise<boolean>;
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
    return ehTipo(tipo) && guardar(PREFIXO_DO_TIPO + chaveDoTipo(tipo), tipo);
  },
};
