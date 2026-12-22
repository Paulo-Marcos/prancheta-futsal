import { useLayoutEffect, useRef, useState } from "react";
import { faltaEspaco } from "@/infraestrutura/aparelho/memoria";
import { RegistroIlegivel } from "@/infraestrutura/aparelho/registros";
import { useSaidaProtegida } from "./useSaidaProtegida";

/** "falta" é quando a própria tela segurou, porque há algo a completar antes. */
export type Resultado = "guardou" | "recusou" | "falta";

type Falha = "sem espaço" | "ilegível" | "sem saber";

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
  const [falhou, setFalhou] = useState<Falha | false>(false);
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
    let motivo: Falha = "sem saber";
    try {
      do {
        gravado = ultimo.current.valor;
        resultado = await ultimo.current.gravar();
      } while (resultado === "guardou" && ultimo.current.valor !== gravado);
    } catch (falha) {
      resultado = "recusou";
      if (faltaEspaco(falha)) motivo = "sem espaço";
      if (falha instanceof RegistroIlegivel) motivo = "ilegível";
    }
    gravando.current = false;
    setFalhou(resultado === "recusou" && motivo);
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
