import { useEffect, useState } from "react";
import type { Posicao } from "@/dominio/jogada/jogada";
import {
  guardarPosicaoEscolhida,
  lerPosicaoEscolhida,
} from "@/infraestrutura/aparelho/posicaoEscolhida";

const POSICAO_INICIAL: Posicao = "E";

/** Nula só enquanto lê o aparelho, para não acender a posição errada por um instante. */
export function usePosicaoEscolhida(): [Posicao | null, (posicao: Posicao) => void] {
  const [posicao, setPosicao] = useState<Posicao | null>(null);

  useEffect(() => {
    let ativo = true;
    void lerPosicaoEscolhida().then((guardada) => {
      // Quem já tocou numa posição enquanto lia vale mais do que o guardado.
      if (ativo) setPosicao((atual) => atual ?? guardada ?? POSICAO_INICIAL);
    });
    return () => {
      ativo = false;
    };
  }, []);

  function escolher(nova: Posicao) {
    setPosicao(nova);
    void guardarPosicaoEscolhida(nova);
  }
  return [posicao, escolher];
}
