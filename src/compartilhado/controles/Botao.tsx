import { useRef, type ComponentRef, type RefObject } from "react";
import { Pressable, StyleSheet, type StyleProp, type View, type ViewStyle } from "react-native";
import { alturas, cores, raios } from "../tema/tema";
import { Icone, type NomeDeIcone } from "./Icone";
import { Texto } from "./Texto";
import { useFocoAoAbrir } from "./useFocoAoAbrir";

type Props = {
  children: string;
  aoTocar: () => void;
  /** Uma ação principal por tela. */
  tipo?: "principal" | "secundario";
  /** Nasce em foco, para quem vem pelo teclado. */
  comFoco?: boolean;
  /** Para a tela levar o foco até aqui depois. */
  ref?: RefObject<ComponentRef<typeof View> | null>;
  style?: StyleProp<ViewStyle>;
};

export function Botao(props: Props) {
  const { children, aoTocar, tipo = "principal", comFoco = false, ref, style } = props;
  const proprio = useRef<ComponentRef<typeof View>>(null);
  const botao = ref ?? proprio;
  useFocoAoAbrir(botao, comFoco);
  const secundario = tipo === "secundario";
  return (
    <Pressable
      ref={botao}
      role="button"
      onPress={aoTocar}
      style={({ pressed }) => [
        estilos.botao,
        secundario && estilos.secundario,
        pressed && estilos.pressionado,
        style,
      ]}
    >
      <Texto tamanho={16} peso={700} cor={secundario ? cores.azul : cores.cartao} numberOfLines={1}>
        {children}
      </Texto>
    </Pressable>
  );
}

type BotaoDeIconeProps = {
  icone: NomeDeIcone;
  rotulo: string;
  aoTocar: () => void;
  desativado?: boolean;
  espessura?: number;
};

export function BotaoDeIcone(props: BotaoDeIconeProps) {
  const { icone, rotulo, aoTocar, desativado = false, espessura } = props;
  return (
    <Pressable
      role="button"
      aria-label={rotulo}
      disabled={desativado}
      onPress={aoTocar}
      style={({ pressed }) => [
        estilos.botao,
        estilos.secundario,
        estilos.quadrado,
        pressed && estilos.pressionado,
      ]}
    >
      <Icone nome={icone} cor={desativado ? cores.apagado : cores.azul} espessura={espessura} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  botao: {
    minHeight: alturas.botao,
    paddingHorizontal: 10,
    borderRadius: raios.botao,
    backgroundColor: cores.azul,
    alignItems: "center",
    justifyContent: "center",
  },
  secundario: { backgroundColor: cores.cartao, borderWidth: 1.5, borderColor: cores.linha },
  quadrado: { width: alturas.botao, height: alturas.botao, paddingHorizontal: 0 },
  pressionado: { opacity: 0.8 },
});
