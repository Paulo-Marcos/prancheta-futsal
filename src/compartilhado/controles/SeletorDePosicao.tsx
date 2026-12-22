import { Pressable, StyleSheet, View } from "react-native";
import { NOME_DA_POSICAO, POSICOES, type Posicao } from "@/dominio/jogada/jogada";
import { cores } from "../tema/tema";
import { Texto } from "./Texto";
import { useOpcoesPorTeclado } from "./useOpcoesPorTeclado";

type Props = { escolhida: Posicao | null; aoEscolher: (posicao: Posicao) => void };

/** Como cabe embaixo da letra. O leitor de tela ouve o nome inteiro. */
const NOME_CURTO: Record<Posicao, string> = {
  F: "Fixo",
  D: "Ala dir.",
  E: "Ala esq.",
  P: "Pivô",
};

/** "Eu sou": o amarelo daqui é o mesmo da sua peça na quadra. */
export function SeletorDePosicao({ escolhida, aoEscolher }: Props) {
  const opcao = useOpcoesPorTeclado({ valores: POSICOES, escolhido: escolhida, aoEscolher });
  return (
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
            style={estilos.opcao}
          >
            <Letra posicao={posicao} tamanho={46} marcada={marcada} />
            <Texto tamanho={13} peso={marcada ? 700 : 500}>
              {NOME_CURTO[posicao]}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

type LetraProps = {
  posicao: Posicao | null;
  tamanho: number;
  marcada: boolean;
  /** Sobre o marinho a borda é branca, como a da peça. */
  noEscuro?: boolean;
};

/** A posição num disco, como a peça. Vazio enquanto o app lê qual é a sua. */
export function Letra({ posicao, tamanho, marcada, noEscuro = false }: LetraProps) {
  return (
    <View
      style={[
        estilos.letra,
        { width: tamanho, height: tamanho, borderRadius: tamanho / 2 },
        marcada && estilos.marcada,
        noEscuro && estilos.noEscuro,
      ]}
    >
      <Texto tamanho={tamanho > 40 ? 17 : 13} peso={800} style={{ lineHeight: tamanho - 4 }}>
        {posicao}
      </Texto>
    </View>
  );
}

function comMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const estilos = StyleSheet.create({
  opcoes: { flexDirection: "row", gap: 4 },
  opcao: { flex: 1, minHeight: 72, alignItems: "center", gap: 6 },
  letra: {
    borderWidth: 2,
    borderColor: cores.apagado,
    backgroundColor: cores.cartao,
    alignItems: "center",
    justifyContent: "center",
  },
  marcada: { borderColor: cores.tinta, backgroundColor: cores.voce },
  noEscuro: { borderColor: cores.cartao },
});
