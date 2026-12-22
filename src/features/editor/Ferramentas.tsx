import { useRef, type ComponentRef, type RefObject } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { alternarComEspaco } from "@/compartilhado/controles/alternarComEspaco";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { alturas, cores } from "@/compartilhado/tema/tema";

type Foco = RefObject<ComponentRef<typeof View> | null>;

type Props = {
  /** Sem peça escolhida não há em quem usar. */
  desativadas?: boolean;
  /** O ícone ao lado do nome, na altura de um campo. */
  emLinha?: boolean;
  curvando: boolean;
  bloqueando: boolean;
  aoDarABola: () => void;
  aoCurvar: () => void;
  aoBloquear: () => void;
  /** Para a tela devolver o foco quando a curva fica pronta. */
  botaoCurvar: Foco;
  /** Quem deu a bola pelo teclado volta para cá. */
  comFoco: boolean;
};

export function Ferramentas(props: Props) {
  const {
    desativadas = false,
    emLinha = false,
    curvando,
    bloqueando,
    aoDarABola,
    aoCurvar,
    aoBloquear,
    botaoCurvar,
    comFoco,
  } = props;
  return (
    <View style={estilos.fila}>
      <Ferramenta
        icone="bola"
        nome="Dar a bola"
        desativada={desativadas}
        emLinha={emLinha}
        aoTocar={aoDarABola}
        comFoco={comFoco}
      />
      <Ferramenta
        ref={botaoCurvar}
        icone="curva"
        nome="Curvar"
        ligada={curvando}
        desativada={desativadas}
        emLinha={emLinha}
        aoTocar={aoCurvar}
      />
      <Ferramenta
        icone="bloqueio"
        nome="Bloquear"
        ligada={bloqueando}
        desativada={desativadas}
        emLinha={emLinha}
        aoTocar={aoBloquear}
      />
    </View>
  );
}

type FerramentaProps = {
  ref?: Foco;
  icone: NomeDeIcone;
  nome: string;
  /** Presente nas que ligam e desligam. */
  ligada?: boolean;
  desativada: boolean;
  emLinha: boolean;
  aoTocar: () => void;
  comFoco?: boolean;
};

function Ferramenta({
  ref,
  icone,
  nome,
  ligada,
  desativada,
  emLinha,
  aoTocar,
  comFoco = false,
}: FerramentaProps) {
  const proprio = useRef<ComponentRef<typeof View>>(null);
  const botao = ref ?? proprio;
  useFocoAoAbrir(botao, comFoco);
  const cor = desativada ? cores.suave : ligada ? cores.marinho : cores.tinta;
  return (
    <Pressable
      ref={botao}
      role={ligada === undefined ? "button" : "switch"}
      aria-checked={ligada}
      aria-label={nome}
      disabled={desativada}
      onPress={aoTocar}
      onKeyDown={ligada === undefined || desativada ? undefined : alternarComEspaco(aoTocar)}
      style={[
        estilos.ferramenta,
        emLinha && estilos.emLinha,
        ligada && estilos.ligada,
        desativada && estilos.desativada,
      ]}
    >
      <Icone nome={icone} tamanho={emLinha ? 20 : 22} cor={cor} />
      <Texto tamanho={emLinha ? 14 : 13} peso={600} cor={cor} numberOfLines={1}>
        {nome}
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: "row", gap: 8 },
  ferramenta: {
    flex: 1,
    minHeight: 60,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: cores.linha,
    backgroundColor: cores.cartao,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  emLinha: { flexDirection: "row", minHeight: alturas.campo, borderRadius: 12 },
  desativada: { backgroundColor: cores.fundo },
  ligada: { borderColor: cores.azul, backgroundColor: cores.azulClaro },
});
