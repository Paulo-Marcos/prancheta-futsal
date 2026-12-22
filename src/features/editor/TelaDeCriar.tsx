import { useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { coresDaQuadra } from "@/compartilhado/quadra/cores";
import { Miniatura } from "@/compartilhado/quadra/Miniatura";
import { cores } from "@/compartilhado/tema/tema";
import { desenharFormacao, FORMACOES, type Formacao } from "@/dominio/jogada/formacoes";
import { limparLinha } from "@/dominio/tatica/textos";
import { TIPO_INICIAL, type GrupoDeTipos } from "@/dominio/tatica/tipos";
import { EscolhaDeTipo } from "./EscolhaDeTipo";
import { Formulario, Grupo } from "./Formulario";

export type Comeco = { nome: string; tipo: string; formacao: Formacao };

type Props = {
  grupos: readonly GrupoDeTipos[];
  /** Diz se guardou. */
  aoCriarTipo: (tipo: string) => Promise<boolean>;
  aoAbrirQuadra: (comeco: Comeco) => void;
  /** Leva o nome já escrito. */
  aoCopiar: (nome: string) => void;
};

export function TelaDeCriar({ grupos, aoCriarTipo, aoAbrirQuadra, aoCopiar }: Props) {
  const campo = useRef<ComponentRef<typeof TextInput>>(null);
  const [escrito, setEscrito] = useState("");
  const nome = limparLinha(escrito);
  const [tipo, setTipo] = useState(TIPO_INICIAL);
  const [formacao, setFormacao] = useState<Formacao>("3-1");
  const [conferido, setConferido] = useState(false);
  const semNome = nome === "";

  function abrir() {
    setConferido(true);
    if (semNome) campo.current?.focus();
    else aoAbrirQuadra({ nome, tipo, formacao });
  }

  return (
    <Formulario titulo="Criar tática" acao={{ nome: "Abrir a quadra", aoTocar: abrir }}>
      <CampoDeTexto
        ref={campo}
        rotulo="Nome"
        value={escrito}
        onChangeText={setEscrito}
        maxLength={60}
        erro={conferido && semNome ? "Dê um nome à tática." : null}
      />
      <EscolhaDeTipo grupos={grupos} tipo={tipo} aoEscolher={setTipo} aoCriar={aoCriarTipo} />
      <Grupo nome="Começar de" cresce>
        <Comecos escolhida={formacao} aoEscolher={setFormacao} aoCopiar={() => aoCopiar(nome)} />
      </Grupo>
    </Formulario>
  );
}

type ComecosProps = {
  escolhida: Formacao;
  aoEscolher: (formacao: Formacao) => void;
  aoCopiar: () => void;
};

/** As formações são uma escolha só; copiar é outro caminho e abre a lista de prontas. */
function Comecos({ escolhida, aoEscolher, aoCopiar }: ComecosProps) {
  const opcao = useOpcoesPorTeclado({ valores: FORMACOES, escolhido: escolhida, aoEscolher });
  return (
    <View role="radiogroup" aria-label="Começar de" style={estilos.grade}>
      {FORMACOES.map((formacao, i) => (
        <Pressable
          key={formacao}
          {...opcao(i)}
          role="radio"
          aria-checked={formacao === escolhida}
          aria-label={formacao}
          style={[estilos.cartao, formacao === escolhida && estilos.marcado]}
        >
          <View style={estilos.quadra}>
            <Miniatura desenho={desenharFormacao(formacao)} passo={0} />
          </View>
          <Texto tamanho={13} peso={700} numberOfLines={1} style={estilos.nome}>
            {formacao}
          </Texto>
        </Pressable>
      ))}
      <Pressable role="button" onPress={aoCopiar} style={estilos.cartao}>
        <View style={[estilos.quadra, estilos.copiar]}>
          <Icone nome="copiar" cor={cores.marinho} />
        </View>
        <Texto tamanho={13} peso={700} numberOfLines={1} style={estilos.nome}>
          Copiar pronta
        </Texto>
      </Pressable>
    </View>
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
  // A borda cresce para dentro: o cartão não muda de tamanho ao ser marcado.
  marcado: {
    borderColor: cores.azul,
    borderWidth: 2.5,
    backgroundColor: cores.azulClaro,
    paddingHorizontal: 5,
    paddingTop: 5,
    paddingBottom: 7,
  },
  // "Copiar pronta" cabe numa linha também em 360 px.
  nome: { marginHorizontal: -4 },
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
