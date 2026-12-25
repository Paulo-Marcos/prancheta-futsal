import { useRef, type ComponentRef, type RefObject } from "react";
import { Pressable, StyleSheet, type StyleProp, type View, type ViewStyle } from "react-native";
import { alturas, cores, raios } from "../tema/tema";
import { Icone, type NomeDeIcone } from "./Icone";
import { Texto } from "./Texto";
import { useFocoAoAbrir } from "./useFocoAoAbrir";

type Props = {
  children: string;
  aoTocar: () => void;
  /**
   * Uma ação principal por tela. "perigo" é a que perde trabalho; "texto", a que menos pesa; "feito",
   * a que já valeu; "definitivo", a que não se desfaz.
   */
  tipo?: keyof typeof COR_DO_TEXTO;
  /** À esquerda do nome. */
  icone?: NomeDeIcone;
  /** Seta à direita do nome, para quem leva adiante. */
  comSeta?: boolean;
  /** Presente no botão que liga e desliga: o leitor de tela ouve se está ligado. */
  ligado?: boolean;
  /** Presente quando ainda não dá para tocar: apaga o botão, e o leitor de tela ouve por quê. */
  porQueNao?: string;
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
  feito: cores.ok,
  definitivo: cores.cartao,
} as const;

export function Botao(props: Props) {
  const {
    children,
    aoTocar,
    tipo = "principal",
    icone,
    comSeta,
    ligado,
    porQueNao,
    comFoco = false,
    ref,
    style,
  } = props;
  const proprio = useRef<ComponentRef<typeof View>>(null);
  const botao = ref ?? proprio;
  useFocoAoAbrir(botao, comFoco);
  const apagado = porQueNao !== undefined;
  const cor = apagado ? cores.suave : COR_DO_TEXTO[tipo];
  return (
    <Pressable
      ref={botao}
      role="button"
      {...(apagado && { disabled: true, "aria-label": `${children}. ${porQueNao}` })}
      {...(ligado !== undefined && dizerLigado(ligado))}
      onPress={aoTocar}
      style={({ pressed }) => [
        estilos.botao,
        tipo !== "principal" && estilos[tipo],
        pressed && estilos.pressionado,
        style,
        apagado && estilos.apagado,
      ]}
    >
      {icone && (
        <Icone nome={icone} cor={cor} tamanho={20} espessura={tipo === "feito" ? 3 : undefined} />
      )}
      <Texto tamanho={16} peso={700} cor={cor} numberOfLines={1}>
        {children}
      </Texto>
      {comSeta && <Icone nome="avanca" cor={cor} />}
    </Pressable>
  );
}

/** `aria-pressed` só existe na web, e os tipos do React Native não o conhecem. */
const dizerLigado = (ligado: boolean) =>
  ({ accessibilityState: { selected: ligado }, "aria-pressed": ligado }) as object;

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
  feito: { backgroundColor: cores.okFundo },
  definitivo: { backgroundColor: cores.erro },
  apagado: { backgroundColor: cores.azulApagado },
  quadrado: { width: alturas.botao, height: alturas.botao, paddingHorizontal: 0 },
  pressionado: { opacity: 0.8 },
});
