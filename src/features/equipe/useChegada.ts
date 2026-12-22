import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import type { VoltaDoGoogle } from "@/infraestrutura/equipe/conta";

/** O que pode vir no endereço: o código do convite, depois de `#`, e o que o Google acrescenta. */
const DE_FORA = ["#", "code", "error", "error_code", "error_description"] as const;

export type Chegada = VoltaDoGoogle & { "#"?: string };

/**
 * O que o endereço trouxe para esta tela, lido uma vez. Ele sai logo do endereço: lá, o código do
 * convite e o do Google iriam junto numa captura de tela, no histórico ou num link copiado.
 */
export function useChegada(): Chegada {
  const doEndereco = useLocalSearchParams<Record<(typeof DE_FORA)[number], string>>();
  const [chegada, setChegada] = useState<Chegada>(doEndereco);
  const veio = DE_FORA.some((nome) => doEndereco[nome] !== undefined);
  // Outro convite colado na mesma aba muda só o endereço, sem abrir a página de novo.
  if (veio && DE_FORA.some((nome) => doEndereco[nome] !== (chegada as typeof doEndereco)[nome])) {
    setChegada(doEndereco);
  }

  useEffect(() => {
    if (veio) router.setParams(Object.fromEntries(DE_FORA.map((nome) => [nome, undefined])));
  }, [veio]);
  return chegada;
}
