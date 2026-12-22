import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Gaveta, LinhaDaGaveta, ParDeBotoes } from "@/compartilhado/controles/Gaveta";
import type { Variante } from "@/dominio/jogada/jogada";

type OpcoesProps = {
  passo: number;
  aoCriarVariante: () => void;
  aoApagar: () => void;
  aoFechar: () => void;
};

export function OpcoesDoPasso({ passo, aoCriarVariante, aoApagar, aoFechar }: OpcoesProps) {
  const noInicio = passo === 0;
  return (
    <Gaveta titulo={noInicio ? "Posição inicial" : `Passo ${passo}`} aoFechar={aoFechar}>
      <View>
        <LinhaDaGaveta
          icone="ramo"
          nome="Criar variante daqui"
          apoio={noInicio ? "Repete só a posição inicial" : "Repete a tática até este passo"}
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

type NovaProps = {
  /** Até que passo ela repete a variante aberta. */
  ate: number;
  existentes: readonly Variante[];
  aoCriar: (variante: { nome: string; quandoUsar: string }) => void;
  aoFechar: () => void;
};

export function NovaVariante({ ate, existentes, aoCriar, aoFechar }: NovaProps) {
  const [nome, setNome] = useState("");
  const [quandoUsar, setQuandoUsar] = useState("");
  const [conferido, setConferido] = useState(false);
  const repetido = existentes.some((variante) => variante.nome === nome.trim());
  const erros = {
    nome: !nome.trim()
      ? "Dê um nome à variante."
      : repetido
        ? "Já existe uma variante com esse nome."
        : null,
    quandoUsar: quandoUsar.trim() ? null : "Diga em que situação ela é a escolha certa.",
  };

  function criar() {
    setConferido(true);
    if (erros.nome || erros.quandoUsar) return;
    aoCriar({ nome: nome.trim(), quandoUsar: quandoUsar.trim() });
  }

  return (
    <Gaveta
      titulo="Criar variante"
      apoio={ate === 0 ? "Começa da mesma posição inicial." : `Começa igual até o passo ${ate}.`}
      aoFechar={aoFechar}
    >
      <CampoDeTexto
        rotulo="Nome"
        value={nome}
        onChangeText={setNome}
        maxLength={60}
        erro={conferido ? erros.nome : null}
      />
      <CampoDeTexto
        rotulo="Quando usar"
        value={quandoUsar}
        onChangeText={setQuandoUsar}
        alto={76}
        maxLength={200}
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
        {variantes.map(({ id, nome, quandoUsar }) => (
          <LinhaDaGaveta
            key={id}
            icone={id === aberta ? "certo" : "ramo"}
            nome={nome}
            apoio={id === aberta ? "Aberta agora" : quandoUsar || undefined}
            aoTocar={() => aoEscolher(id)}
          />
        ))}
      </View>
      <Botao tipo="secundario" aoTocar={aoFechar}>
        Fechar
      </Botao>
    </Gaveta>
  );
}

type SairProps = {
  /** O que se perde. */
  perda: string;
  aoSalvar: () => void;
  aoFicar: () => void;
  aoDescartar: () => void;
};

export function SairSemSalvar({ perda, aoSalvar, aoFicar, aoDescartar }: SairProps) {
  return (
    <Gaveta titulo="Sair sem salvar?" apoio={perda} aoFechar={aoFicar}>
      <View style={estilos.pilha}>
        <Botao aoTocar={aoSalvar}>Salvar e sair</Botao>
        <Botao tipo="secundario" aoTocar={aoFicar}>
          Continuar editando
        </Botao>
        <Botao tipo="perigo" aoTocar={aoDescartar}>
          Descartar mudanças
        </Botao>
      </View>
    </Gaveta>
  );
}

export function NaoSalvou({ aoFechar }: { aoFechar: () => void }) {
  return (
    <Gaveta
      titulo="Não foi possível salvar"
      apoio="O aparelho está sem espaço ou não deixa o app guardar. Suas mudanças continuam aqui. Libere espaço e salve de novo."
      aoFechar={aoFechar}
    >
      <Botao tipo="secundario" aoTocar={aoFechar}>
        Continuar editando
      </Botao>
    </Gaveta>
  );
}

const estilos = StyleSheet.create({
  pilha: { gap: 10 },
});
