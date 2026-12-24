import { useRef, type ComponentRef, type RefObject } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { alternarComEspaco } from "@/compartilhado/controles/alternarComEspaco";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { alturas, cores, DESTAQUE } from "@/compartilhado/tema/tema";

type Foco = RefObject<ComponentRef<typeof View> | null>;

type Props = {
  /** Sem peça escolhida não há em quem usar. */
  desativadas?: boolean;
  /** No tutorial só esta serve, ou nenhuma. O leitor de tela ouve por que as outras estão apagadas. */
  tarefa?: { liberada: boolean; porQueNao: string };
  curvando: boolean;
  bloqueando: boolean;
  aoDarABola: () => void;
  aoCurvar: () => void;
  aoBloquear: () => void;
  /** Para a tela devolver o foco quando a curva fica pronta. */
  botaoCurvar?: Foco;
  /** Onde o texto do passo não está à vista: vira a quarta ferramenta, e todas ficam mais baixas. */
  aoAbrirTexto?: () => void;
  botaoDoTexto?: Foco;
  /** Quem deu a bola pelo teclado volta para cá. */
  comFoco: boolean;
};

export function Ferramentas(props: Props) {
  const {
    desativadas = false,
    tarefa,
    curvando,
    bloqueando,
    aoDarABola,
    aoCurvar,
    aoBloquear,
    botaoCurvar,
    aoAbrirTexto,
    botaoDoTexto,
    comFoco,
  } = props;
  const comum = {
    desativada: desativadas || tarefa !== undefined,
    porQueNao: tarefa?.porQueNao,
    baixa: aoAbrirTexto !== undefined || tarefa !== undefined,
  };
  return (
    <View style={estilos.fila}>
      <Ferramenta
        icone="bola"
        nome="Dar a bola"
        aoTocar={aoDarABola}
        comFoco={comFoco}
        {...comum}
        {...(tarefa?.liberada && { desativada: false, emDestaque: true })}
      />
      <Ferramenta
        ref={botaoCurvar}
        icone="curva"
        nome="Curvar"
        ligada={curvando}
        aoTocar={aoCurvar}
        {...comum}
      />
      <Ferramenta
        icone="bloqueio"
        nome="Bloquear"
        ligada={bloqueando}
        aoTocar={aoBloquear}
        {...comum}
      />
      {aoAbrirTexto && (
        <Ferramenta
          ref={botaoDoTexto}
          icone="lapis"
          nome="Texto"
          aoTocar={aoAbrirTexto}
          {...comum}
        />
      )}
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
  porQueNao?: string;
  emDestaque?: boolean;
  baixa: boolean;
  aoTocar: () => void;
  comFoco?: boolean;
};

function Ferramenta({
  ref,
  icone,
  nome,
  ligada,
  desativada,
  porQueNao,
  emDestaque = false,
  baixa,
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
      aria-label={desativada && porQueNao ? `${nome}. ${porQueNao}` : nome}
      disabled={desativada}
      onPress={aoTocar}
      onKeyDown={ligada === undefined || desativada ? undefined : alternarComEspaco(aoTocar)}
      style={[
        estilos.ferramenta,
        baixa && estilos.baixa,
        ligada && estilos.ligada,
        desativada && estilos.desativada,
        emDestaque && [estilos.emDestaque, DESTAQUE],
      ]}
    >
      <Icone nome={icone} tamanho={baixa ? 20 : 22} cor={cor} />
      <Texto tamanho={13} peso={600} cor={cor} numberOfLines={1}>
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
  baixa: { minHeight: alturas.campo, borderRadius: 12, gap: 1 },
  desativada: { backgroundColor: cores.fundo },
  emDestaque: { borderColor: cores.azul },
  ligada: { borderColor: cores.azul, backgroundColor: cores.azulClaro },
});
