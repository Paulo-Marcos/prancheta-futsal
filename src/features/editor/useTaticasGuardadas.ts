import { useLeitura, type Leitura as LeituraDe } from "@/compartilhado/useLeitura";
import { SEM_MARCAS } from "@/dominio/tatica/lista";
import { agruparTipos } from "@/dominio/tatica/tipos";
import { marcasNoAparelho, type Marca } from "@/infraestrutura/aparelho/marcas";
import { taticasNoAparelho, type Guardadas } from "@/infraestrutura/aparelho/taticas";

export type Leitura = LeituraDe<Guardadas>;

/** Juntas, para a lista nunca mostrar as táticas sem o que a pessoa marcou nelas. */
async function lerTudo() {
  const [guardadas, marcas] = await Promise.all([taticasNoAparelho.ler(), marcasNoAparelho.ler()]);
  return { ...guardadas, marcas };
}

/** As táticas da pessoa e o que ela marcou, nelas e nas de exemplo. */
export function useTaticasGuardadas(opcoes?: Parameters<typeof useLeitura>[1]) {
  const { leitura, relerSe, reler } = useLeitura(lerTudo, opcoes);
  return {
    leitura,
    marcas: typeof leitura === "string" ? SEM_MARCAS : leitura.marcas,
    /** Os tipos de referência, os criados e os que as táticas usam. */
    grupos: agruparTipos(typeof leitura === "string" ? [] : tiposDaPessoa(leitura)),
    criarTipo: async (tipo: string) => relerSe(await taticasNoAparelho.guardarTipo(tipo)),
    /** Diz se guardou. */
    marcar: async (marca: Marca, idDaTatica: string, ligar: boolean) =>
      relerSe(await marcasNoAparelho.marcar(marca, idDaTatica, ligar)),
    // Não relê: a tela que mostra a tática ainda está aberta, e diria que ela sumiu.
    apagar: taticasNoAparelho.apagar,
    tentarDeNovo: reler,
  };
}

function tiposDaPessoa({ taticas, tipos }: Guardadas): string[] {
  return [...tipos, ...taticas.map(({ tipo }) => tipo)];
}
