import { useLayoutEffect, useRef, useState } from "react";
import { faltaEspaco } from "@/infraestrutura/aparelho/memoria";
import { useSaidaProtegida } from "./useSaidaProtegida";

/** "falta" é quando a própria tela segurou, porque há algo a completar antes. */
export type Resultado = "guardou" | "recusou" | "falta";

type Pedido = {
  /** O que está na tela agora. Se mudar enquanto grava, grava de novo antes de sair. */
  valor: unknown;
  mudou: boolean;
  gravar: () => Promise<Resultado>;
  /** Tudo salvo, ou nada a salvar: hora de fechar a tela. */
  aoConcluir: () => void;
  /** Presente quando voltar só fecha uma etapa de dentro da tela. */
  recuar?: () => void;
};

/** Salvar, sair e falhar: o que é igual em toda tela que edita algo guardado. */
export function useGravacao({ valor, mudou, gravar, aoConcluir, recuar }: Pedido) {
  const saida = useSaidaProtegida(mudou, recuar);
  const [falhou, setFalhou] = useState<false | "sem espaço" | "sem saber">(false);
  const gravando = useRef(false);
  const ultimo = useRef({ valor, gravar });
  useLayoutEffect(() => {
    ultimo.current = { valor, gravar };
  });

  async function salvar(): Promise<Resultado | "gravando"> {
    if (gravando.current) return "gravando";
    gravando.current = true;
    setFalhou(false);
    let gravado: unknown;
    let resultado: Resultado;
    let cheio = false;
    try {
      do {
        gravado = ultimo.current.valor;
        resultado = await ultimo.current.gravar();
      } while (resultado === "guardou" && ultimo.current.valor !== gravado);
    } catch (falha) {
      resultado = "recusou";
      cheio = faltaEspaco(falha);
    }
    gravando.current = false;
    setFalhou(resultado === "recusou" && (cheio ? "sem espaço" : "sem saber"));
    return resultado;
  }

  async function concluir() {
    if (mudou && (await salvar()) !== "guardou") return;
    saida.liberar();
    aoConcluir();
  }

  async function salvarESair() {
    const resultado = await salvar();
    if (resultado === "guardou") saida.sair();
    // Na recusa a saída continua pedida: Tentar de novo segue para onde a pessoa ia.
    if (resultado === "falta") saida.ficar();
  }

  return {
    falhou,
    saindo: saida.pedindo,
    concluir: () => void concluir(),
    salvarESair: () => void salvarESair(),
    tentarDeNovo: () => void (saida.pedindo ? salvarESair() : concluir()),
    descartar: saida.sair,
    ficar() {
      setFalhou(false);
      saida.ficar();
    },
  };
}
