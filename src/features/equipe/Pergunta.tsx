import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Botao } from "@/compartilhado/controles/Botao";
import { Texto } from "@/compartilhado/controles/Texto";
import type { Falha } from "@/dominio/equipe/falhas";
import { FRASES, type Frase } from "./frases";

type Props = {
  /** O que vai acontecer, uma frase por linha. */
  textos: readonly string[];
  falha?: Falha | null;
  /** Como dizer a falha, quando aqui ela quer dizer outra coisa. */
  dizer?: (falha: Falha) => Frase;
  confirmar: { nome: string; aoTocar: () => void; tipo?: "principal" | "definitivo" };
  aoVoltar: () => void;
  /** Entre o texto e os botões, para quem precisa escrever antes de confirmar. */
  children?: ReactNode;
};

const dizerSempre = (falha: Falha) => FRASES[falha];

/** Diz o que muda antes de mudar. Quem vem pelo teclado nasce em "Voltar". */
export function Pergunta(props: Props) {
  const { textos, falha = null, dizer = dizerSempre, confirmar, aoVoltar, children } = props;
  return (
    <>
      {textos.map((texto) => (
        <Texto key={texto} tamanho={16} style={estilos.texto}>
          {texto}
        </Texto>
      ))}
      {children}
      {falha && <Alerta {...dizer(falha)} />}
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
