import { useRef, useState } from "react";
import type { Falha, Resposta } from "@/dominio/equipe/falhas";
import { contarGravacao } from "@/infraestrutura/equipe/gravacoes";

/** Traz como a equipe ficou, sabendo o que falhou, se algo falhou. */
export type Reler = (falha: Falha | null) => Promise<unknown>;

/**
 * Um pedido ao servidor por vez: o segundo toque não manda outro. Dando certo, o envio só termina quando
 * a tela já mostra como a equipe ficou. Falhando, termina junto com o aviso: com a rede ruim, reler
 * deixaria o botão ocupado mais meio minuto.
 */
export function useEnvio(reler: Reler) {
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
    // Mesmo falhando: a resposta pode ter se perdido depois de o servidor gravar.
    contarGravacao();
    if ("falha" in resposta) {
      setFalha(resposta.falha);
      terminar();
      await reler(resposta.falha);
      return;
    }
    await aoDarCerto?.(resposta.valor);
    await reler(null);
    terminar();
  }

  function terminar() {
    ocupado.current = false;
    setEnviando(false);
  }

  return { enviando, falha, enviar };
}

export type Envio = ReturnType<typeof useEnvio>;
