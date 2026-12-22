import { useRef, type ComponentRef, type RefObject } from "react";
import { Pressable, StyleSheet, type StyleProp, type View, type ViewStyle } from "react-native";
import { alturas, cores, raios } from "../tema/tema";
import { Icone, type NomeDeIcone } from "./Icone";
import { Texto } from "./Texto";
import { useFocoAoAbrir } from "./useFocoAoAbrir";

type Props = {
  children: string;
  aoTocar: () => void;
  /** Uma ação principal por tela. "perigo" é a que perde trabalho; "texto", a que menos pesa. */
  tipo?: keyof typeof COR_DO_TEXTO;
  /** À esquerda do nome. */
  icone?: NomeDeIcone;
  /** Seta à direita do nome, para quem leva adiante. */
  comSeta?: boolean;
  /** Nasce em foco, para quem vem pelo teclado. */
  comFoco?: boolean;
  /** Para a tela levar o foco até aqui depois. */
  ref?: RefObject<ComponentRef<typeof View> | null>;
  style?: StyleProp<ViewStyle>;
};

const COR_DO_TEXTO = {
  principal: cores.cartao,
  secundario: cores.azul,
  perigo: cores.erro,
  texto: cores.azul,
} as const;

export function Botao(props: Props) {
  const {
    children,
    aoTocar,
    tipo = "principal",
    icone,
    comSeta,
    comFoco = false,
    ref,
    style,
  } = props;
  const proprio = useRef<ComponentRef<typeof View>>(null);
  const botao = ref ?? proprio;
  useFocoAoAbrir(botao, comFoco);
  return (
    <Pressable
      ref={botao}
      role="button"
      onPress={aoTocar}
      style={({ pressed }) => [
        estilos.botao,
        tipo !== "principal" && estilos[tipo],
        pressed && estilos.pressionado,
        style,
      ]}
    >
      {icone && <Icone nome={icone} cor={COR_DO_TEXTO[tipo]} tamanho={20} />}
      <Texto tamanho={16} peso={700} cor={COR_DO_TEXTO[tipo]} numberOfLines={1}>
        {children}
      </Texto>
      {comSeta && <Icone nome="avanca" cor={COR_DO_TEXTO[tipo]} />}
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
      <Icone nome={icone} cor={desativado ? cores.contorno : cores.azul} espessura={espessura} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  botao: {
    minHeight: alturas.botao,
    paddingHorizontal: 10,
    borderRadius: raios.botao,
    backgroundColor: cores.azul,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secundario: { backgroundColor: cores.cartao, borderWidth: 1.5, borderColor: cores.linha },
  perigo: { backgroundColor: "transparent" },
  texto: { minHeight: alturas.toque, backgroundColor: "transparent" },
  quadrado: { width: alturas.botao, height: alturas.botao, paddingHorizontal: 0 },
  pressionado: { opacity: 0.8 },
});
