import { useRef, type ComponentRef, type ReactNode, type RefObject } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { alturas, cores } from "@/compartilhado/tema/tema";
import type { Desenho } from "@/dominio/jogada/jogada";
import { Ferramentas } from "./Ferramentas";
import { QuemEstaEmQuadra } from "./QuemEstaEmQuadra";
import type { useGestos } from "./useGestos";

type Foco = RefObject<ComponentRef<typeof View> | null>;

type Props = {
  desenho: Desenho;
  passo: number;
  gestos: ReturnType<typeof useGestos>;
  peloTeclado: boolean;
  botaoCurvar: Foco;
  /** Para a folha do texto devolver o foco ao fechar. */
  botaoDoTexto: Foco;
  aoMudar: (como: (desenho: Desenho) => Desenho) => void;
  aoAbrirTexto: () => void;
};

/**
 * Na quadra inteira o painel tem uma linha só, da mesma altura sempre: a quadra fica com o resto e
 * não muda de tamanho nem de lugar quando a linha troca.
 */
export function LinhaDoPainel(props: Props) {
  const { desenho, passo, gestos, peloTeclado, botaoCurvar, botaoDoTexto } = props;
  const { aoMudar, aoAbrirTexto } = props;
  const { aviso, modo, escolhida } = gestos;
  const { marcarMudanca, ehEco } = useEcoDoToque();
  const comFoco = peloTeclado && gestos.focoNoPainel;

  /** As ferramentas nascem onde estava o aviso: o segundo toque de um toque duplo não é nelas. */
  const semEco = (agir: () => void) => () => {
    if (!ehEco()) agir();
  };

  function escolherConteudo(): ReactNode {
    if (aviso !== null) {
      return (
        <Recado
          key={aviso}
          texto={aviso}
          comFoco={peloTeclado && escolhida !== null}
          aoFechar={() => {
            marcarMudanca();
            gestos.fecharAviso();
          }}
        />
      );
    }
    if (modo === "bola") return <QuemRecebe peloTeclado={peloTeclado} />;
    if (passo === 0) return <QuemEstaEmQuadra desenho={desenho} aoMudar={aoMudar} lado />;
    if (escolhida) {
      return (
        <Ferramentas
          curvando={modo === "curvar"}
          bloqueando={desenho.passos[passo - 1]?.bloqueio === escolhida}
          aoDarABola={semEco(() => gestos.agir(null, "bola"))}
          aoCurvar={semEco(gestos.ligarCurva)}
          aoBloquear={semEco(gestos.bloquear)}
          botaoCurvar={botaoCurvar}
          botaoDoTexto={botaoDoTexto}
          aoAbrirTexto={semEco(aoAbrirTexto)}
          comFoco={comFoco}
        />
      );
    }
    const texto = desenho.passos[passo - 1]?.texto.trim() ?? "";
    return (
      <Campo
        ref={botaoDoTexto}
        rotulo={texto ? `O que acontece neste passo: ${texto}` : "O que acontece neste passo"}
        icone="lapis"
        aoTocar={semEco(aoAbrirTexto)}
        comFoco={comFoco}
      >
        <Texto
          tamanho={16}
          cor={texto ? cores.tinta : cores.suave}
          numberOfLines={1}
          style={estilos.escrito}
        >
          {texto || "O que acontece neste passo"}
        </Texto>
      </Campo>
    );
  }

  return (
    <View testID="linha-do-painel" style={estilos.linha}>
      {escolherConteudo()}
    </View>
  );
}

type RecadoProps = { texto: string; comFoco: boolean; aoFechar: () => void };

function Recado({ texto, comFoco, aoFechar }: RecadoProps) {
  // Nasce debaixo do dedo que o causou: um toque duplo o fecharia antes de ser lido.
  const { ehEco } = useEcoDoToque(true);
  return (
    <Campo
      rotulo={`${texto} Fechar aviso`}
      icone="fechar"
      comFoco={comFoco}
      aoTocar={() => !ehEco() && aoFechar()}
    >
      <Texto aria-live="polite" tamanho={14} numberOfLines={2} style={estilos.escrito}>
        {texto}
      </Texto>
    </Campo>
  );
}

function QuemRecebe({ peloTeclado }: { peloTeclado: boolean }) {
  return (
    <Texto aria-live="polite" tamanho={14} cor={cores.suave} numberOfLines={2}>
      <Texto tamanho={14} peso={800}>
        Quem recebe?
      </Texto>
      {peloTeclado
        ? " Mova a mira com as setas e confirme com Enter."
        : " Toque em uma peça, ou em um ponto da quadra para lançar no espaço."}
    </Texto>
  );
}

type CampoProps = {
  ref?: Foco;
  rotulo: string;
  icone: NomeDeIcone;
  comFoco: boolean;
  aoTocar: () => void;
  children: ReactNode;
};

/** Parece o campo de texto, mas é um botão. */
function Campo({ ref, rotulo, icone, comFoco, aoTocar, children }: CampoProps) {
  const proprio = useRef<ComponentRef<typeof View>>(null);
  const botao = ref ?? proprio;
  useFocoAoAbrir(botao, comFoco);
  return (
    <Pressable
      ref={botao}
      role="button"
      aria-label={rotulo}
      onPress={aoTocar}
      style={estilos.campo}
    >
      {children}
      <Icone nome={icone} cor={cores.azul} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  linha: { height: alturas.campo, justifyContent: "center" },
  campo: {
    height: "100%",
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: cores.contorno,
    backgroundColor: cores.cartao,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  escrito: { flex: 1 },
});
