import { useState } from "react";
import {
  alternarBloqueio,
  curvar,
  escreverTexto,
  moverPeca,
  passarBola,
} from "@/dominio/jogada/edicao";
import { temMarcadores } from "@/dominio/jogada/formacoes";
import { ehPosicao, parteDe, podeTerABola, type Bola, type Peca } from "@/dominio/jogada/jogada";
import type { Ponto } from "@/dominio/quadra/medidas";
import { nomeDosAdversarios } from "./nomes";
import type { Modo } from "./QuadraDoEditor";
import type { useEdicao } from "./useEdicao";

/** O que cada gesto faz com a tática, e o que ele deixa na tela: a peça escolhida, o modo, o aviso. */
export function useGestos(edicao: ReturnType<typeof useEdicao>) {
  const { desenho, passo } = edicao;
  const [modo, setModo] = useState<Modo>("mover");
  const [marcada, setMarcada] = useState<Peca | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [focoNoPainel, setFocoNoPainel] = useState(false);
  // Desfazer pode tirar da quadra a peça que estava escolhida.
  const escolhida = marcada && desenho.inicio.pecas[marcada] ? marcada : null;
  const noInicio = passo === 0;

  /** Todo gesto apaga o aviso do anterior e deixa o seu, se tiver. */
  function agir(novoAviso: string | null = null, novoModo: Modo = "mover") {
    setFocoNoPainel(modo === "bola");
    setAviso(novoAviso);
    setModo(novoModo);
  }

  /** O passo aberto mudou: a escolha era do outro. */
  function recomecar(novoAviso: string | null = null) {
    agir(novoAviso);
    setFocoNoPainel(false);
    setMarcada(null);
  }

  return {
    modo,
    escolhida,
    aviso,
    /** O que tinha o foco saiu da tela, e quem usa o teclado segue do painel. */
    focoNoPainel,
    agir,
    recomecar,

    fecharAviso() {
      agir();
      setFocoNoPainel(true);
    },
    largarPeca() {
      recomecar();
      setFocoNoPainel(true);
    },

    tocar(peca: Peca | null) {
      edicao.fecharGrupo();
      agir(null, peca === escolhida ? modo : "mover");
      if (!noInicio) return setMarcada(peca);
      if (peca && podeTerABola(desenho, peca)) edicao.mudar((atual) => passarBola(atual, 0, peca));
    },

    mover(peca: Peca, ponto: Ponto, tecla: boolean) {
      // Quem arrasta outra peça não está mais curvando esta.
      agir(null, peca === escolhida ? modo : "mover");
      if (!noInicio) setMarcada(peca);
      edicao.mudar(
        (atual) => moverPeca(atual, passo, peca, ponto),
        tecla ? `andar:${peca}` : undefined,
      );
    },

    curvarAte(ponto: Ponto, tecla: boolean) {
      if (!escolhida) return;
      edicao.mudar(
        (atual) => curvar(atual, passo, escolhida, ponto),
        tecla ? `curvar:${escolhida}` : undefined,
      );
    },

    darABola(destino: Bola) {
      agir();
      edicao.mudar((atual) => passarBola(atual, passo, destino));
    },

    ligarCurva() {
      if (modo === "curvar") return agir();
      const corre = escolhida && desenho.passos[passo - 1]?.movimentos[escolhida];
      if (corre) agir(null, "curvar");
      else agir("Arraste a peça antes de curvar a corrida.");
    },

    bloquear() {
      if (!escolhida || !ehPosicao(escolhida)) return agir("Só atletas da equipe bloqueiam.");
      if (!temMarcadores(desenho)) {
        return agir(`Ligue os ${nomeDosAdversarios(parteDe(desenho))} no Início para bloquear.`);
      }
      agir(null, modo);
      edicao.mudar((atual) => alternarBloqueio(atual, passo, escolhida));
    },

    escrever: (texto: string) =>
      edicao.mudar((atual) => escreverTexto(atual, passo, texto), "texto"),
  };
}
