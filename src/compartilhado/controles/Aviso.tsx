import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { cores, raios } from "../tema/tema";
import { Botao } from "./Botao";
import { Icone, type NomeDeIcone } from "./Icone";
import { Texto } from "./Texto";

type Props = {
  icone: NomeDeIcone;
  titulo: string;
  texto: string;
  acao?: { nome: string; aoTocar: () => void; tipo?: "principal" | "secundario" };
  /** No lugar da ação, quando ela pede outro botão ou a largura toda. */
  children?: ReactNode;
};

/** Cartão de estado: o que aconteceu e o próximo passo. */
export function Aviso({ icone, titulo, texto, acao, children }: Props) {
  return (
    <View style={estilos.cartao}>
      <View style={estilos.icone}>
        <Icone nome={icone} cor={cores.marinho} tamanho={26} />
      </View>
      <View style={estilos.largo}>
        <Texto role="heading" aria-level={2} tamanho={18} peso={800}>
          {titulo}
        </Texto>
        <Texto cor={cores.suave} style={estilos.texto}>
          {texto}
        </Texto>
      </View>
      {acao && (
        <Botao tipo={acao.tipo} aoTocar={acao.aoTocar} style={estilos.botao}>
          {acao.nome}
        </Botao>
      )}
      {children !== undefined && <View style={estilos.largo}>{children}</View>}
    </View>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    backgroundColor: cores.cartao,
    borderRadius: raios.cartao,
    padding: 24,
    alignItems: "flex-start",
    gap: 12,
  },
  icone: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: cores.azulClaro,
    alignItems: "center",
    justifyContent: "center",
  },
  texto: { marginTop: 4 },
  botao: { paddingHorizontal: 20 },
  largo: { alignSelf: "stretch" },
});
