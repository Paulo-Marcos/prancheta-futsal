import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Botao } from "@/compartilhado/controles/Botao";
import { Texto } from "@/compartilhado/controles/Texto";
import type { Falha } from "@/dominio/equipe/falhas";
import { FRASES } from "./frases";

type Props = {
  /** O que vai acontecer, uma frase por linha. */
  textos: readonly string[];
  falha?: Falha | null;
  confirmar: { nome: string; aoTocar: () => void; tipo?: "principal" | "definitivo" };
  aoVoltar: () => void;
  /** Entre o texto e os botões, para quem precisa escrever antes de confirmar. */
  children?: ReactNode;
};

/** Diz o que muda antes de mudar. Quem vem pelo teclado nasce em "Voltar". */
export function Pergunta({ textos, falha = null, confirmar, aoVoltar, children }: Props) {
  return (
    <>
      {textos.map((texto) => (
        <Texto key={texto} tamanho={16} style={estilos.texto}>
          {texto}
        </Texto>
      ))}
      {children}
      {falha && <Alerta {...FRASES[falha]} />}
      <View style={estilos.botoes}>
        <Botao tipo={confirmar.tipo} aoTocar={confirmar.aoTocar}>
          {confirmar.nome}
        </Botao>
        <Botao tipo="secundario" comFoco aoTocar={aoVoltar}>
          Voltar
        </Botao>
      </View>
    </>
  );
}

const estilos = StyleSheet.create({ texto: { lineHeight: 23.2 }, botoes: { gap: 10 } });
