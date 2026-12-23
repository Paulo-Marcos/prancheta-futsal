import { useCallback, useState } from "react";
import { atualizarOLugar, lerTaticasDoLugar, taticasDoLugar } from "@/compartilhado/lugar/abertura";
import { acharDeQuem } from "@/compartilhado/lugar/lugar";
import { useGuarda } from "@/compartilhado/lugar/useGuarda";
import { useLeitura, type Leitura as LeituraDe } from "@/compartilhado/useLeitura";
import { SEM_MARCAS } from "@/dominio/tatica/lista";
import { agruparTipos } from "@/dominio/tatica/tipos";
import { marcasNoAparelho, type Marca } from "@/infraestrutura/aparelho/marcas";
import type { Guardadas } from "@/infraestrutura/aparelho/taticas";
import type { Procurado, TaticasDoLugar } from "@/infraestrutura/equipe/lerDoLugar";

export type Leitura = LeituraDe<Guardadas>;

type Opcoes = {
  /** Não troca por baixo o que a pessoa está editando. */
  emEdicao?: boolean;
  /** O que o endereço pede: se está em outro lugar da pessoa, ela passa para lá. */
  procurado?: Procurado;
};

/**
 * As táticas do lugar em que a pessoa está e o que ela marcou nelas. Vêm juntas, para a lista nunca
 * mostrar uma sem o que ela marcou.
 */
export function useTaticasGuardadas({ emEdicao, procurado }: Opcoes = {}) {
  const { tipo, id } = procurado ?? {};
  const buscar = useCallback(
    () => lerTaticasDoLugar(tipo && id !== undefined ? { tipo, id } : undefined),
    [tipo, id],
  );
  const { leitura, relerSe, reler } = useLeitura(buscar, {
    emEdicao,
    atualizar: emEdicao ? undefined : atualizarOLugar,
  });
  /** Na equipe, o tipo criado agora ainda não está em nenhuma tática dela. */
  const [criados, setCriados] = useState<readonly string[]>([]);
  const lida = typeof leitura === "string" ? null : leitura;
  const noLugar = taticasDoLugar(acharDeQuem(lida?.lugar ?? null));
  const { guardar, rascunhoDe } = useGuarda({
    tipo: "tatica",
    lugar: lida?.lugar ?? null,
    guardarNoLugar: noLugar.guardar,
  });

  return {
    leitura,
    /** Nulo para quem não tem equipe. */
    lugar: lida?.lugar ?? null,
    marcas: lida?.marcas ?? SEM_MARCAS,
    /** Os tipos de referência, os criados e os que as táticas usam. */
    grupos: agruparTipos([...(lida ? tiposDaPessoa(lida) : []), ...criados]),
    async criarTipo(tipo: string) {
      const guardou = await relerSe(await noLugar.guardarTipo(tipo));
      if (guardou) setCriados([...criados, tipo]);
      return guardou;
    },
    /** Diz se guardou. */
    marcar: async (marca: Marca, idDaTatica: string, ligar: boolean) =>
      relerSe(await noLugar.marcar(marca, idDaTatica, ligar)),
    conferirUso: noLugar.conferirUso,
    /** O que a pessoa editou ou criou agora, a partir do que ela abriu. Diz se guardou. */
    guardar,
    rascunhoDe,
    // Não relê: a tela que mostra a tática ainda está aberta, e diria que ela sumiu.
    apagar: noLugar.apagar,
    tentarDeNovo: reler,
  };
}

/** O que a pessoa marcou nas táticas de exemplo, que são do app e não de um lugar. */
export function useMarcasDeExemplo() {
  const { leitura, relerSe } = useLeitura(marcasNoAparelho.ler);
  return {
    marcas: typeof leitura === "string" ? SEM_MARCAS : leitura,
    marcar: async (marca: Marca, idDaTatica: string, ligar: boolean) =>
      relerSe(await marcasNoAparelho.marcar(marca, idDaTatica, ligar)),
  };
}

function tiposDaPessoa({ taticas, tipos }: TaticasDoLugar): string[] {
  return [...tipos, ...taticas.map(({ tipo }) => tipo)];
}
