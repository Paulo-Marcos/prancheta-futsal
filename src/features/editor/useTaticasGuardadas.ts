import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { agruparTipos } from "@/dominio/tatica/tipos";
import { taticasNoAparelho, type Guardadas } from "@/infraestrutura/aparelho/taticas";

export type Leitura = "lendo" | "falhou" | Guardadas;

/** As táticas da pessoa, relidas sempre que a tela volta a aparecer: o editor pode tê-las mudado. */
export function useTaticasGuardadas() {
  const [leitura, setLeitura] = useState<Leitura>("lendo");

  const ler = useCallback(() => {
    let vale = true;
    taticasNoAparelho.ler().then(
      (guardadas) => vale && setLeitura(guardadas),
      () => vale && setLeitura("falhou"),
    );
    return () => {
      vale = false;
    };
  }, []);
  useFocusEffect(ler);

  return {
    leitura,
    /** Os tipos de referência, os criados e os que as táticas usam. */
    grupos: agruparTipos(typeof leitura === "string" ? [] : tiposDaPessoa(leitura)),
    async criarTipo(tipo: string): Promise<boolean> {
      const guardou = await taticasNoAparelho.guardarTipo(tipo);
      if (guardou) ler();
      return guardou;
    },
    tentarDeNovo: () => void ler(),
  };
}

function tiposDaPessoa({ taticas, tipos }: Guardadas): string[] {
  return [...tipos, ...taticas.map(({ tipo }) => tipo)];
}
