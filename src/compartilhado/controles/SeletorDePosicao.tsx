import { Pressable, StyleSheet, View } from "react-native";
import { nomearPosicao, type PosicaoNaEquipe } from "@/dominio/equipe/posicao";
import { POSICOES, type Posicao } from "@/dominio/jogada/jogada";
import { cores } from "../tema/tema";
import { Texto } from "./Texto";
import { useOpcoesPorTeclado } from "./useOpcoesPorTeclado";

type PropsDoGrupo<P> = {
  /** O que está sendo escolhido, para leitor de tela. */
  rotulo: string;
  posicoes: readonly P[];
  escolhida: P | null;
  aoEscolher: (posicao: P) => void;
  /** Onde a escolha é o assunto da tela. */
  grande?: boolean;
};
type Props = Omit<PropsDoGrupo<Posicao>, "rotulo" | "posicoes">;

/** Como cabe embaixo da letra. O leitor de tela ouve o nome inteiro. */
const NOME_CURTO: Record<PosicaoNaEquipe, string> = {
  F: "Fixo",
  D: "Ala dir.",
  E: "Ala esq.",
  P: "Pivô",
  G: "Goleiro",
};

/** "Eu sou": o amarelo daqui é o mesmo da sua peça na quadra. */
export function SeletorDePosicao(props: Props) {
  return <EscolhaDePosicao rotulo="Eu sou" posicoes={POSICOES} {...props} />;
}

/** Uma posição entre as que quem usa oferecer: a da quadra, ou a de alguém da equipe. */
export function EscolhaDePosicao<P extends PosicaoNaEquipe>(props: PropsDoGrupo<P>) {
  const { rotulo, posicoes, escolhida, aoEscolher, grande = false } = props;
  const opcao = useOpcoesPorTeclado({ valores: posicoes, escolhido: escolhida, aoEscolher });
  return (
    <View role="radiogroup" aria-label={rotulo} style={estilos.opcoes}>
      {posicoes.map((posicao, i) => {
        const marcada = posicao === escolhida;
        return (
          <Pressable
            key={posicao}
            {...opcao(i)}
            role="radio"
            aria-checked={marcada}
            aria-label={nomearPosicao(posicao)}
            style={[estilos.opcao, grande && estilos.maior]}
          >
            <Letra posicao={posicao} tamanho={grande ? 50 : 46} marcada={marcada} />
            <Texto tamanho={grande ? 14 : 13} peso={marcada ? 700 : 500}>
              {NOME_CURTO[posicao]}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

type LetraProps = {
  posicao: PosicaoNaEquipe | null;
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

const estilos = StyleSheet.create({
  opcoes: { flexDirection: "row", gap: 4 },
  opcao: { flex: 1, minHeight: 72, alignItems: "center", gap: 6 },
  maior: { minHeight: 76 },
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
