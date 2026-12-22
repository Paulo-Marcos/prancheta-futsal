import { useRef, useState } from "react";
import type { Falha, Resposta } from "@/dominio/equipe/falhas";

/**
 * Um pedido ao servidor por vez: o segundo toque não manda outro. Dando certo ou não, `reler` traz como
 * a equipe ficou, e o envio só termina quando a tela já mostra.
 */
export function useEnvio(reler: () => Promise<unknown>) {
  const ocupado = useRef(false);
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState<Falha | null>(null);

  async function enviar<T>(
    pedir: () => Promise<Resposta<T>>,
    aoDarCerto?: (valor: T) => unknown,
  ): Promise<void> {
    if (ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    setFalha(null);
    const resposta = await pedir();
    if ("falha" in resposta) setFalha(resposta.falha);
    else await aoDarCerto?.(resposta.valor);
    await reler();
    ocupado.current = false;
    setEnviando(false);
  }

  return { enviando, falha, enviar };
}

export type Envio = ReturnType<typeof useEnvio>;
