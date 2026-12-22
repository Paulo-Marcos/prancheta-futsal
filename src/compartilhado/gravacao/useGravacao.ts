import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { faltaEspaco } from "@/infraestrutura/aparelho/memoria";
import { RegistroIlegivel } from "@/infraestrutura/aparelho/registros";
import { NaoSubiu } from "@/infraestrutura/equipe/recusa";
import type { GuardaDoRascunho } from "../lugar/useGuarda";
import { useSaidaProtegida } from "./useSaidaProtegida";

/** "falta" é quando a própria tela segurou, porque há algo a completar antes. */
export type Resultado = "guardou" | "recusou" | "falta";

type Falha = "sem espaço" | "ilegível" | "sem saber";

type Pedido<T> = {
  /** O que está na tela agora. Se mudar enquanto grava, grava de novo antes de sair. */
  valor: T;
  mudou: boolean;
  gravar: () => Promise<Resultado>;
  /** Tudo salvo, ou nada a salvar: hora de fechar a tela. */
  aoConcluir: () => void;
  /** Presente quando voltar só fecha uma etapa de dentro da tela. */
  recuar?: () => void;
  /** Presente quando salvar depende da internet: cada mudança já fica no aparelho. */
  rascunho?: GuardaDoRascunho<T>;
};

/** Salvar, sair e falhar: o que é igual em toda tela que edita algo guardado. */
export function useGravacao<T>(pedido: Pedido<T>) {
  const { valor, mudou, gravar, aoConcluir, recuar, rascunho } = pedido;
  const saida = useSaidaProtegida(mudou, recuar);
  const [falhou, setFalhou] = useState<Falha | NaoSubiu | false>(false);
  const [salvando, setSalvando] = useState(false);
  const gravando = useRef(false);
  const ultimo = useRef({ valor, gravar });
  useLayoutEffect(() => {
    ultimo.current = { valor, gravar };
  });

  const inicial = useRef(valor);
  const guardarRascunho = useEffectEvent(() => {
    // Desfazer tudo é não ter mudado nada: não sobra o que enviar depois.
    void (mudou ? rascunho?.guardar(valor) : rascunho?.descartar());
  });
  useEffect(() => {
    if (valor !== inicial.current) guardarRascunho();
  }, [valor]);

  /** Uma vez, com o que está na tela agora. */
  async function tentar(): Promise<{ resultado: Resultado; motivo: Falha | NaoSubiu }> {
    try {
      return { resultado: await ultimo.current.gravar(), motivo: "sem saber" };
    } catch (falha) {
      return { resultado: "recusou", motivo: explicar(falha) };
    }
  }

  async function salvar(): Promise<Resultado | "gravando"> {
    if (gravando.current) return "gravando";
    gravando.current = true;
    setSalvando(true);
    setFalhou(false);
    let gravado: T;
    let tentativa;
    do {
      gravado = ultimo.current.valor;
      tentativa = await tentar();
      // Também na recusa do servidor: o que se mudou na espera precisa entrar no rascunho.
    } while (
      ultimo.current.valor !== gravado &&
      (tentativa.resultado === "guardou" || tentativa.motivo instanceof NaoSubiu)
    );
    const { resultado, motivo } = tentativa;
    if (resultado === "guardou") await rascunho?.descartar();
    gravando.current = false;
    setSalvando(false);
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
    /** Só quando a espera é da internet: no aparelho, salvar é na hora. */
    salvando: salvando && rascunho !== undefined,
    saindo: saida.pedindo,
    concluir: () => void concluir(),
    salvarESair: () => void salvarESair(),
    tentarDeNovo: () => void (saida.pedindo ? salvarESair() : concluir()),
    descartar() {
      void rascunho?.descartar();
      saida.sair();
    },
    /** O que a pessoa fez já está em outro lugar: solta a tela para quem chama navegar. */
    liberar: saida.liberar,
    ficar() {
      setFalhou(false);
      saida.ficar();
    },
  };
}

function explicar(falha: unknown): Falha | NaoSubiu {
  // Sem rascunho, sair perde: vale a pergunta de quem não conseguiu guardar no aparelho.
  if (falha instanceof NaoSubiu && falha.rascunho) return falha;
  if (falha instanceof RegistroIlegivel) return "ilegível";
  return faltaEspaco(falha) ? "sem espaço" : "sem saber";
}
