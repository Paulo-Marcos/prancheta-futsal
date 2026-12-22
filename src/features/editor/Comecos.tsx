import { useRef, type ComponentRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { coresDaQuadra } from "@/compartilhado/quadra/cores";
import { Miniatura } from "@/compartilhado/quadra/Miniatura";
import { cores } from "@/compartilhado/tema/tema";
import { desenharFormacao, FORMACOES_DA_PARTE, type Formacao } from "@/dominio/jogada/formacoes";
import { pontoDaBola } from "@/dominio/jogada/quadro";
import { QUADRA, type Parte } from "@/dominio/quadra/medidas";

type ComecosProps = {
  parte: Parte;
  escolhida: Formacao;
  aoEscolher: (formacao: Formacao) => void;
  /** Sem isto, não há pronta para copiar. */
  aoCopiar?: () => void;
};

/**
 * As formações são uma escolha só; copiar é outro caminho e abre a lista de prontas. Nasce com o foco:
 * é uma etapa nova na mesma tela, e quem usa o leitor não veria que ela mudou.
 */
export function Comecos({ parte, escolhida, aoEscolher, aoCopiar }: ComecosProps) {
  const formacoes = FORMACOES_DA_PARTE[parte];
  const opcao = useOpcoesPorTeclado<Formacao>({
    valores: formacoes,
    escolhido: escolhida,
    aoEscolher,
  });
  const grupo = useRef<ComponentRef<typeof View>>(null);
  useFocoAoAbrir(grupo, true);
  return (
    <View ref={grupo} role="radiogroup" aria-label="Começar de" tabIndex={-1} style={estilos.grade}>
      {formacoes.map((formacao, i) => (
        <Pressable
          key={formacao}
          {...opcao(i)}
          role="radio"
          aria-checked={formacao === escolhida}
          aria-label={formacao}
          style={[estilos.cartao, formacao === escolhida && estilos.marcado]}
        >
          <View style={estilos.quadra}>
            <Partida formacao={formacao} parte={parte} />
          </View>
          <Texto tamanho={13} peso={700} numberOfLines={1} style={estilos.nome}>
            {formacao}
          </Texto>
        </Pressable>
      ))}
      {aoCopiar ? (
        <Pressable role="button" onPress={aoCopiar} style={estilos.cartao}>
          <View style={[estilos.quadra, estilos.copiar]}>
            <Icone nome="copiar" cor={cores.marinho} />
          </View>
          <Texto tamanho={13} peso={700} numberOfLines={1} style={estilos.nome}>
            Copiar pronta
          </Texto>
        </Pressable>
      ) : (
        <View style={estilos.vaga} />
      )}
    </View>
  );
}

/** Pouco mais que meia quadra, em metros: do gol de quem tem a bola até o círculo do meio. */
const TRECHOS = { deles: [-2, 22.4], nosso: [17.6, 42] } as const;

/** Na quadra inteira, a metade em que a bola começa: a quadra toda não caberia no cartão. */
function Partida({ formacao, parte }: { formacao: Formacao; parte: Parte }) {
  const desenho = desenharFormacao(formacao, parte);
  const [, y] = pontoDaBola(desenho.inicio, parte);
  const trecho = y < QUADRA.meioCampo ? TRECHOS.deles : TRECHOS.nosso;
  return (
    <Miniatura desenho={desenho} passo={0} trecho={parte === "inteira" ? trecho : undefined} />
  );
}

const VAO = 8;

const estilos = StyleSheet.create({
  // As duas linhas dividem a altura que sobra, até a quadra ocupar a largura do cartão.
  grade: {
    flexGrow: 1,
    maxHeight: 320,
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "stretch",
    gap: VAO,
  },
  cartao: {
    // Três por linha: um terço da grade menos a sua parte dos dois vãos.
    flexBasis: "30%",
    flexGrow: 1,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: cores.linha,
    paddingHorizontal: 6,
    paddingTop: 6,
    paddingBottom: 8,
    alignItems: "center",
    gap: 6,
    backgroundColor: cores.cartao,
  },
  /** Segura o lugar do sexto cartão, para o quinto não ficar maior que os outros. */
  vaga: { flexBasis: "30%", flexGrow: 1, paddingHorizontal: 6, borderWidth: 1.5, opacity: 0 },
  // A borda cresce para dentro: o cartão não muda de tamanho ao ser marcado.
  marcado: {
    borderColor: cores.azul,
    borderWidth: 2.5,
    backgroundColor: cores.azulClaro,
    paddingHorizontal: 5,
    paddingTop: 5,
    paddingBottom: 7,
  },
  // "Contra-ataque" cabe numa linha também em 360 px: o nome pode entrar na folga do cartão.
  nome: { marginHorizontal: -6, maxWidth: "120%" },
  // Em tela baixa a quadra encolhe, e o marinho preenche os lados, como na tática.
  quadra: {
    width: "100%",
    flexGrow: 1,
    flexBasis: 48,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: coresDaQuadra.entorno,
  },
  copiar: { backgroundColor: cores.azulClaro, alignItems: "center", justifyContent: "center" },
});
