import { Pressable, StyleSheet, View } from "react-native";
import { NOME_DA_POSICAO, POSICOES, type Posicao } from "@/dominio/jogada/jogada";
import { alturas, cores } from "../tema/tema";
import { Texto } from "./Texto";
import { useOpcoesPorTeclado } from "./useOpcoesPorTeclado";

type Props = { escolhida: Posicao | null; aoEscolher: (posicao: Posicao) => void };

/** "Eu sou": o amarelo daqui é o mesmo da sua peça na quadra. */
export function SeletorDePosicao({ escolhida, aoEscolher }: Props) {
  const opcao = useOpcoesPorTeclado({ valores: POSICOES, escolhido: escolhida, aoEscolher });
  return (
    <View style={estilos.linha}>
      <Texto peso={700}>Eu sou</Texto>
      <View role="radiogroup" aria-label="Eu sou" style={estilos.opcoes}>
        {POSICOES.map((posicao, i) => {
          const marcada = posicao === escolhida;
          return (
            <Pressable
              key={posicao}
              {...opcao(i)}
              role="radio"
              aria-checked={marcada}
              aria-label={comMaiuscula(NOME_DA_POSICAO[posicao])}
              style={[estilos.posicao, marcada && estilos.marcada]}
            >
              <Texto tamanho={17} peso={800}>
                {posicao}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function comMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const estilos = StyleSheet.create({
  linha: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  opcoes: { flexDirection: "row", gap: 8 },
  posicao: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: alturas.toque / 2,
    borderWidth: 2,
    borderColor: cores.apagado,
    backgroundColor: cores.cartao,
    alignItems: "center",
    justifyContent: "center",
  },
  marcada: { borderColor: cores.tinta, backgroundColor: cores.voce },
});
