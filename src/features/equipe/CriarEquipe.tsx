import { useState } from "react";
import { StyleSheet } from "react-native";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Botao } from "@/compartilhado/controles/Botao";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { primeiroNome, TAMANHO_DO_NOME_DA_EQUIPE } from "@/dominio/equipe/equipe";
import { limparLinha } from "@/dominio/tatica/textos";
import { Dica } from "./Dica";
import { FRASES } from "./frases";
import { Abertura, Corpo } from "./Pagina";
import type { Envio } from "./useEnvio";

type Props = { pessoa: string; envio: Envio; aoCriar: (nome: string) => void };

/** Quem entrou e ainda não tem equipe. */
export function CriarEquipe({ pessoa, envio, aoCriar }: Props) {
  const nome = primeiroNome(pessoa);
  return (
    <Corpo>
      <Abertura
        titulo={nome ? `Oi, ${nome}` : "Oi"}
        texto="Dê um nome para a sua equipe. Dá para mudar depois."
      />
      <NomeDaEquipe acao="Criar equipe" fazendo="Criando…" envio={envio} aoConfirmar={aoCriar}>
        <Dica icone="elo">Recebeu um convite? Abra o link que mandaram para você.</Dica>
      </NomeDaEquipe>
    </Corpo>
  );
}

type PropsDoNome = {
  inicial?: string;
  acao: string;
  /** O que o botão diz enquanto espera o servidor. */
  fazendo: string;
  envio: Envio;
  aoConfirmar: (nome: string) => void;
  /** Entre o campo e o botão, enquanto nada deu errado. */
  children?: React.ReactNode;
};

/** O campo do nome e o botão, para criar e para renomear. */
export function NomeDaEquipe(props: PropsDoNome) {
  const { inicial = "", acao, fazendo, envio, aoConfirmar, children } = props;
  const [nome, setNome] = useState(inicial);
  const [falta, setFalta] = useState(false);

  function confirmar() {
    const limpo = limparLinha(nome);
    setFalta(limpo === "");
    if (limpo) aoConfirmar(limpo);
  }

  return (
    <>
      <CampoDeTexto
        rotulo="Nome da equipe"
        value={nome}
        onChangeText={(texto) => {
          setNome(texto);
          setFalta(false);
        }}
        onSubmitEditing={confirmar}
        returnKeyType="done"
        maxLength={TAMANHO_DO_NOME_DA_EQUIPE}
        erro={falta ? "Escreva o nome da equipe." : null}
      />
      {envio.falha ? <Alerta {...FRASES[envio.falha]} /> : children}
      <Botao aoTocar={confirmar} style={estilos.botao}>
        {envio.enviando ? fazendo : acao}
      </Botao>
    </>
  );
}

const estilos = StyleSheet.create({
  botao: { marginTop: "auto" },
});
