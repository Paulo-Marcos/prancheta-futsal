import type { ComponentRef, RefObject } from "react";
import type { View } from "react-native";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import type { Passo } from "@/dominio/jogada/jogada";
import { Ferramentas } from "./Ferramentas";
import type { useGestos } from "./useGestos";

type Props = {
  passo: Passo | undefined;
  gestos: ReturnType<typeof useGestos>;
  peloTeclado: boolean;
  botaoCurvar: RefObject<ComponentRef<typeof View> | null>;
};

/** As ferramentas da peça escolhida e o texto do passo. */
export function PainelDoPasso({ passo, gestos, peloTeclado, botaoCurvar }: Props) {
  const { modo, escolhida, aviso, veioDaBola } = gestos;
  const orientacao = aviso ?? orientar();

  function orientar(): string | null {
    if (!escolhida) return "Toque em uma peça para usar as ferramentas.";
    if (!peloTeclado) return null;
    return modo === "curvar" ? "As setas movem a curva. Enter confirma." : "As setas movem a peça.";
  }

  return (
    <>
      <Ferramentas
        desativadas={!escolhida}
        curvando={modo === "curvar"}
        bloqueando={escolhida !== null && passo?.bloqueio === escolhida}
        aoDarABola={() => gestos.agir(null, "bola")}
        aoCurvar={gestos.ligarCurva}
        aoBloquear={gestos.bloquear}
        botaoCurvar={botaoCurvar}
        comFoco={peloTeclado && veioDaBola}
      />
      <CampoDeTexto
        rotulo="O que acontece neste passo"
        value={passo?.texto ?? ""}
        onChangeText={gestos.escrever}
        maxLength={200}
      />
      {orientacao !== null && (
        <Texto aria-live="polite" tamanho={14} cor={cores.suave}>
          {orientacao}
        </Texto>
      )}
    </>
  );
}
