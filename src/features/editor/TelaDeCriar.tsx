import { useIsFocused } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import type { TextInput } from "react-native";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { useVoltarFecha } from "@/compartilhado/gravacao/useVoltarFecha";
import { FORMACOES_DA_PARTE, type Formacao } from "@/dominio/jogada/formacoes";
import type { Parte } from "@/dominio/quadra/medidas";
import { limparLinha } from "@/dominio/tatica/textos";
import { TIPO_INICIAL, type GrupoDeTipos } from "@/dominio/tatica/tipos";
import { NOME_ESCRITO } from "@/dominio/tatica/limites";
import { Comecos } from "./Comecos";
import { EscolhaDeParte } from "./EscolhaDeParte";
import { EscolhaDeTipo } from "./EscolhaDeTipo";
import { Formulario, Grupo } from "./Formulario";

/** Sem a parte é o ataque. */
export type Comeco = { nome: string; tipo: string; parte?: Parte; formacao: Formacao };

type Props = {
  grupos: readonly GrupoDeTipos[];
  /** Diz se guardou. */
  aoCriarTipo: (tipo: string) => Promise<boolean>;
  aoAbrirQuadra: (comeco: Comeco) => void;
  /** Leva o nome já escrito. */
  aoCopiar: (nome: string) => void;
};

/** Primeiro o que ela é, depois de onde começa: as partidas dependem da parte da quadra. */
export function TelaDeCriar({ grupos, aoCriarTipo, aoAbrirQuadra, aoCopiar }: Props) {
  const campo = useRef<ComponentRef<typeof TextInput>>(null);
  const [etapa, setEtapa] = useState<"dados" | "comeco">("dados");
  const [escrito, setEscrito] = useState("");
  const nome = limparLinha(escrito);
  const [tipo, setTipo] = useState(TIPO_INICIAL);
  const [parte, setParte] = useState<Parte>("ataque");
  const [formacao, setFormacao] = useState<Formacao>(FORMACOES_DA_PARTE.ataque[0]);
  const [conferido, setConferido] = useState(false);
  const { marcarMudanca, ehEco } = useEcoDoToque();
  const semNome = nome === "";

  // Voltar, no navegador e no Android, volta uma etapa. Quem segue adiante solta a tela antes, e
  // quem foi copiar a deixa atrás: ali ela não pode segurar a saída de outra.
  const soltar = useVoltarFecha(useIsFocused() && etapa === "comeco", voltarAosDados);

  function voltarAosDados() {
    setEtapa("dados");
  }

  function escolherParte(nova: Parte) {
    setParte(nova);
    setFormacao(FORMACOES_DA_PARTE[nova][0]);
  }

  function continuar() {
    setConferido(true);
    if (semNome) return campo.current?.focus();
    marcarMudanca();
    setEtapa("comeco");
  }

  /** O botão nasce onde estava "Continuar": o segundo toque de um toque duplo não vale. */
  function abrir() {
    if (ehEco()) return;
    soltar();
    aoAbrirQuadra({ nome, tipo, ...(parte !== "ataque" && { parte }), formacao });
  }

  if (etapa === "comeco") {
    return (
      <Formulario
        titulo="Criar tática"
        volta={{ nome: "Voltar para o nome e a parte", aoTocar: voltarAosDados }}
        acao={{ nome: "Abrir a quadra", aoTocar: abrir }}
      >
        <Grupo nome="Começar de" cresce>
          <Comecos
            parte={parte}
            escolhida={formacao}
            aoEscolher={setFormacao}
            // As prontas são todas de ataque: nas outras partes não há o que copiar.
            aoCopiar={parte === "ataque" ? () => aoCopiar(nome) : undefined}
          />
        </Grupo>
      </Formulario>
    );
  }
  return (
    <Formulario titulo="Criar tática" acao={{ nome: "Continuar", aoTocar: continuar }}>
      <CampoDeTexto
        ref={campo}
        rotulo="Nome"
        value={escrito}
        onChangeText={setEscrito}
        maxLength={NOME_ESCRITO}
        erro={conferido && semNome ? "Dê um nome à tática." : null}
      />
      <Grupo nome="Parte da quadra">
        <EscolhaDeParte escolhida={parte} aoEscolher={escolherParte} />
      </Grupo>
      <EscolhaDeTipo grupos={grupos} tipo={tipo} aoEscolher={setTipo} aoCriar={aoCriarTipo} />
    </Formulario>
  );
}
