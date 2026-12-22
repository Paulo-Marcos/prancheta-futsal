import { StyleSheet } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Texto } from "@/compartilhado/controles/Texto";
import { Etapa } from "./Etapa";

type Props = {
  /** O que fazer antes, e o que dá para fazer depois. */
  texto: string;
  aoEscolher: () => void;
  aoFechar: () => void;
};

/** Quem é dono não deixa a equipe sem ninguém no lugar: leva à lista para escolher. */
export function QuemFica({ texto, aoEscolher, aoFechar }: Props) {
  return (
    <Gaveta titulo="Escolha quem fica no seu lugar" comFechar aoFechar={aoFechar}>
      <Etapa key="quem fica">
        <Texto tamanho={16} style={estilos.texto}>
          {`Toda equipe precisa de um técnico. ${texto}`}
        </Texto>
        <Botao comFoco aoTocar={aoEscolher}>
          Escolher pessoa
        </Botao>
      </Etapa>
    </Gaveta>
  );
}

const estilos = StyleSheet.create({ texto: { lineHeight: 23.2 } });
