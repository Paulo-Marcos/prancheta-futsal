import { useRef, type ComponentRef } from "react";
import { StyleSheet, View, type KeyDownEvent } from "react-native";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { METADE_DE_ATAQUE } from "@/compartilhado/quadra/enquadramento";
import { andarPelaTecla } from "@/compartilhado/quadra/teclado";
import { alturas } from "@/compartilhado/tema/tema";
import type { Ponto } from "@/dominio/quadra/medidas";

type Props = {
  nome: string;
  ponto: Ponto;
  pixelsPorMetro: number;
  /** Enter, Espaço ou o toque duplo do leitor de tela. */
  aoConfirmar: () => void;
  /** Sem isto, as setas ficam com o navegador. */
  aoAndar?: (destino: Ponto) => void;
  comFoco?: boolean;
};

/**
 * A peça para quem não usa o dedo: recebe o foco, anda com as setas e confirma com Enter. Fica por
 * cima da quadra sem tomar o toque, que é da área de arrasto.
 */
export function AlvoDoTeclado(props: Props) {
  const { nome, ponto, pixelsPorMetro, aoConfirmar, aoAndar, comFoco = false } = props;
  const alvo = useRef<ComponentRef<typeof View>>(null);
  useFocoAoAbrir(alvo, comFoco);

  function teclar(evento: KeyDownEvent) {
    const { key, repeat } = evento.nativeEvent;
    const destino = aoAndar && andarPelaTecla(ponto, key);
    if (destino) {
      evento.preventDefault();
      aoAndar(destino);
    } else if ((key === "Enter" || key === " ") && !repeat) {
      evento.preventDefault();
      aoConfirmar();
    }
  }

  return (
    <View
      ref={alvo}
      accessible
      role="button"
      aria-label={nome}
      tabIndex={0}
      onKeyDown={teclar}
      onClick={aoConfirmar}
      style={[
        estilos.alvo,
        {
          left: (ponto[0] - METADE_DE_ATAQUE.x) * pixelsPorMetro - alturas.toque / 2,
          top: (ponto[1] - METADE_DE_ATAQUE.y) * pixelsPorMetro - alturas.toque / 2,
        },
      ]}
    />
  );
}

const estilos = StyleSheet.create({
  alvo: {
    position: "absolute",
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: alturas.toque / 2,
    pointerEvents: "none",
  },
});
