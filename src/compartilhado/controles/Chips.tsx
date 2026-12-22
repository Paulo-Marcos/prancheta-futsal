import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { alturas, cores, raios } from "../tema/tema";
import { Texto } from "./Texto";
import { useOpcoesPorTeclado } from "./useOpcoesPorTeclado";

type Opcao<T> = { valor: T; nome: string };

type Props<T> = {
  /** O que está sendo escolhido, para leitor de tela. */
  rotulo: string;
  opcoes: readonly Opcao<T>[];
  escolhida: T;
  aoEscolher: (valor: T) => void;
  /** Divide a largura por igual, como em iPhone e Android. */
  iguais?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Escolha de uma opção entre poucas: variante, filtro, aparelho. */
export function Chips<T extends string | null>(props: Props<T>) {
  const { rotulo, opcoes, escolhida, aoEscolher, iguais = false, style } = props;
  const valores = opcoes.map(({ valor }) => valor);
  const opcaoDoGrupo = useOpcoesPorTeclado({ valores, escolhido: escolhida, aoEscolher });
  return (
    <View role="radiogroup" aria-label={rotulo} style={[estilos.fila, style]}>
      {opcoes.map(({ valor, nome }, i) => {
        const marcada = valor === escolhida;
        return (
          <Pressable
            key={nome}
            {...opcaoDoGrupo(i)}
            role="radio"
            aria-checked={marcada}
            style={[estilos.chip, marcada && estilos.marcada, iguais && estilos.igual]}
          >
            <Texto tamanho={14} peso={600} cor={marcada ? cores.cartao : cores.tinta}>
              {nome}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: "row", gap: 8 },
  chip: {
    minHeight: alturas.toque,
    paddingHorizontal: 16,
    borderRadius: raios.chip,
    borderWidth: 1.5,
    borderColor: cores.linha,
    backgroundColor: cores.cartao,
    alignItems: "center",
    justifyContent: "center",
  },
  marcada: { backgroundColor: cores.tinta, borderColor: cores.tinta },
  igual: { flex: 1 },
});
