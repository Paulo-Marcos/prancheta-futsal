import { useEffect, useEffectEvent, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Gaveta, LinhaDaGaveta, ParDeBotoes } from "@/compartilhado/controles/Gaveta";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import type { Variante } from "@/dominio/jogada/jogada";
import { limparLinha, limparTexto } from "@/dominio/tatica/textos";
import { LIMITES } from "@/dominio/tatica/limites";

type OpcoesProps = {
  passo: number;
  /** Quantas variantes a tática já tem. */
  variantes: number;
  ajuda?: string;
  aoCriarVariante: () => void;
  aoApagar: () => void;
  aoFechar: () => void;
};

export function OpcoesDoPasso(props: OpcoesProps) {
  const { passo, variantes, ajuda, aoCriarVariante, aoApagar, aoFechar } = props;
  const noInicio = passo === 0;
  const cheia = variantes >= LIMITES.variantes;
  return (
    <Gaveta
      titulo={noInicio ? "Posição inicial" : `Passo ${passo}`}
      apoio={ajuda}
      aoFechar={aoFechar}
    >
      <View>
        <LinhaDaGaveta
          icone="ramo"
          nome="Criar variante daqui"
          apoio={
            cheia
              ? `São ${LIMITES.variantes} variantes, o limite da tática.`
              : noInicio
                ? "Repete só a posição inicial"
                : "Repete a tática até este passo"
          }
          desativada={cheia}
          aoTocar={aoCriarVariante}
        />
        {!noInicio && (
          <LinhaDaGaveta icone="lixeira" nome="Apagar este passo" aoTocar={aoApagar} perigo />
        )}
      </View>
      <Botao tipo="secundario" aoTocar={aoFechar}>
        Fechar
      </Botao>
    </Gaveta>
  );
}

type TextoProps = {
  passo: number;
  texto: string;
  aoEscrever: (texto: string) => void;
  aoFechar: () => void;
  /** Depois de sair da tela: o campo nasce com o foco, e a folha não sabe a quem o devolver. */
  aoSair: () => void;
};

/** O texto vale enquanto se escreve: fechar de qualquer jeito não perde nada. */
export function TextoNaFolha({ passo, texto, aoEscrever, aoFechar, aoSair }: TextoProps) {
  const sair = useEffectEvent(aoSair);
  useEffect(() => () => sair(), []);
  return (
    <Gaveta titulo={`Passo ${passo}`} comFechar aoFechar={aoFechar}>
      <CampoDeTexto
        rotulo="O que acontece neste passo"
        value={texto}
        onChangeText={aoEscrever}
        maxLength={LIMITES.textoDoPasso}
        alto={96}
        autoFocus
      />
      <Botao aoTocar={aoFechar}>Pronto</Botao>
    </Gaveta>
  );
}

type NovaProps = {
  /** Até que passo ela repete a variante aberta. */
  ate: number;
  existentes: readonly Variante[];
  aoCriar: (variante: { nome: string; quandoUsar: string }) => void;
  aoFechar: () => void;
};

export function NovaVariante({ ate, existentes, aoCriar, aoFechar }: NovaProps) {
  const [escrito, setEscrito] = useState({ nome: "", quandoUsar: "" });
  const nome = limparLinha(escrito.nome);
  const quandoUsar = limparTexto(escrito.quandoUsar).trim();
  const [conferido, setConferido] = useState(false);
  const repetido = existentes.some((variante) => limparLinha(variante.nome) === nome);
  const erros = {
    nome: !nome
      ? "Dê um nome à variante."
      : repetido
        ? "Já existe uma variante com esse nome."
        : null,
    quandoUsar: quandoUsar ? null : "Diga em que situação ela é a escolha certa.",
  };

  function criar() {
    setConferido(true);
    if (erros.nome || erros.quandoUsar) return;
    aoCriar({ nome, quandoUsar });
  }

  return (
    <Gaveta
      titulo="Criar variante"
      apoio={ate === 0 ? "Começa da mesma posição inicial." : `Começa igual até o passo ${ate}.`}
      aoFechar={aoFechar}
    >
      <CampoDeTexto
        rotulo="Nome"
        value={escrito.nome}
        onChangeText={(novo) => setEscrito({ ...escrito, nome: novo })}
        maxLength={LIMITES.nomeDaVariante}
        erro={conferido ? erros.nome : null}
      />
      <CampoDeTexto
        rotulo="Quando usar"
        value={escrito.quandoUsar}
        onChangeText={(novo) => setEscrito({ ...escrito, quandoUsar: novo })}
        alto={76}
        maxLength={LIMITES.quandoUsar}
        erro={conferido ? erros.quandoUsar : null}
      />
      <ParDeBotoes
        cancelar={{ nome: "Cancelar", aoTocar: aoFechar }}
        confirmar={{ nome: "Criar variante", aoTocar: criar }}
      />
    </Gaveta>
  );
}

type TrocaProps = {
  variantes: readonly Variante[];
  aberta: string;
  aoEscolher: (id: string) => void;
  aoFechar: () => void;
};

export function TrocaDeVariante({ variantes, aberta, aoEscolher, aoFechar }: TrocaProps) {
  return (
    <Gaveta titulo="Variantes" aoFechar={aoFechar}>
      <View>
        {variantes.map((variante) => (
          <LinhaDeVariante
            key={variante.id}
            variante={variante}
            aberta={variante.id === aberta}
            aoTocar={() => aoEscolher(variante.id)}
          />
        ))}
      </View>
      <Botao tipo="secundario" aoTocar={aoFechar}>
        Fechar
      </Botao>
    </Gaveta>
  );
}

type LinhaProps = { variante: Variante; aberta: boolean; aoTocar: () => void };

function LinhaDeVariante({ variante: { nome, quandoUsar }, aberta, aoTocar }: LinhaProps) {
  const rotulo = aberta ? `${nome}, aberta` : nome;
  return (
    <Pressable
      role="button"
      aria-label={quandoUsar ? `${rotulo}. ${quandoUsar}` : rotulo}
      onPress={aoTocar}
      style={({ pressed }) => [estilos.variante, pressed && estilos.pressionada]}
    >
      <View style={estilos.marca}>
        {aberta && <Icone nome="certo" cor={cores.azul} espessura={3} />}
      </View>
      <View style={estilos.nomes}>
        <Texto tamanho={16} peso={700}>
          {nome}
        </Texto>
        {quandoUsar !== "" && (
          <Texto tamanho={14} cor={cores.suave}>
            {quandoUsar}
          </Texto>
        )}
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  variante: {
    minHeight: 68,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: cores.linha,
  },
  pressionada: { opacity: 0.6 },
  marca: { width: 24, height: 24 },
  nomes: { flex: 1 },
});
