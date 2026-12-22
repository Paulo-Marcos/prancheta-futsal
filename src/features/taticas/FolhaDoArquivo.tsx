import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { NaoGuardou } from "@/compartilhado/controles/NaoGuardou";
import { Texto } from "@/compartilhado/controles/Texto";
import { esperarOEco, useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { tentarGuardar } from "@/compartilhado/tentarGuardar";
import type { Uso } from "@/dominio/treino/uso";

export type Folha = {
  pergunta: "arquivar" | "apagar";
  /** Se a tática estava em algum treino quando se perguntou. */
  uso: Uso;
  /** Por que a última tentativa não valeu. */
  falha: string | null;
};

/** O arquivo de uma tática: sai da lista e volta, ou some de vez. */
export type Arquivo = {
  arquivada: boolean;
  /** Diz se guardou. */
  aoArquivar: (arquivada: boolean) => Promise<boolean>;
  aoConferirUso: () => Promise<Uso>;
  /** Confere o uso de novo antes: outra aba pode tê-la posto num treino. */
  aoApagar: () => Promise<"apagou" | "recusou" | Exclude<Uso, "nenhum">>;
  /** Presente quando ela é da equipe: o que se faz aqui vale para todo mundo. */
  equipe?: string;
  /** Leva para onde a pessoa estava antes da tática. */
  aoConcluir: () => void;
};

const NAO_APAGA_MAIS = {
  "em treino": "Ela entrou num treino. Agora só dá para arquivar.",
  "sem saber": "Um treino não abriu, e ela pode estar nele. Agora só dá para arquivar.",
};

type Props = {
  nome: string;
  /** Só a da pessoa se apaga: a de exemplo vem com o app. */
  minha: boolean;
  arquivo: Arquivo;
  folha: Folha;
  aoMudarFolha: (folha: Folha | null) => void;
};

/** Pergunta antes de arquivar e, a quem quer apagar, pergunta outra vez. */
export function FolhaDoArquivo({ nome, minha, arquivo, folha, aoMudarFolha }: Props) {
  // Os botões nascem onde estavam os do painel, e os de uma pergunta onde estavam os da outra.
  const { marcarMudanca, ehEco } = useEcoDoToque(true);
  // De volta da segunda pergunta, o foco vai para o botão que a abriu.
  const [jaQuisApagar, setJaQuisApagar] = useState(false);
  const gravando = useRef(false);

  function perguntar(nova: Partial<Folha>) {
    marcarMudanca();
    if (nova.pergunta === "apagar") setJaQuisApagar(true);
    aoMudarFolha({ ...folha, falha: null, ...nova });
  }

  /** Só sai depois que o segundo de um toque duplo já não cai na tela seguinte. */
  async function gravar(tentar: () => Promise<Partial<Folha> | null>) {
    if (gravando.current) return;
    gravando.current = true;
    const recusa = await tentar();
    if (recusa === null) {
      await esperarOEco();
      arquivo.aoConcluir();
    } else {
      gravando.current = false;
      perguntar(recusa);
    }
  }

  async function arquivar() {
    const falha = await tentarGuardar(() => arquivo.aoArquivar(true));
    return falha === null ? null : { falha };
  }

  async function apagar() {
    let fim: Awaited<ReturnType<Arquivo["aoApagar"]>> = "recusou";
    const recusa = await tentarGuardar(async () => {
      fim = await arquivo.aoApagar();
      return true;
    });
    if (recusa !== null) return { falha: recusa };
    return responder(fim);
  }

  function responder(fim: Awaited<ReturnType<Arquivo["aoApagar"]>>) {
    if (fim === "apagou") return null;
    if (fim === "recusou") return { falha: "O aparelho não apagou. Tente de novo." };
    return { pergunta: "arquivar", uso: fim, falha: NAO_APAGA_MAIS[fim] } as const;
  }

  function seNaoForEco(agir: () => void) {
    if (!ehEco() && !gravando.current) agir();
  }
  const fechar = () => seNaoForEco(() => aoMudarFolha(null));

  if (folha.pergunta === "apagar") {
    return (
      <Gaveta titulo="Apagar para sempre?" comFechar aoFechar={fechar}>
        <Texto tamanho={16} style={estilos.explicacao}>
          {`“${nome}” e suas variantes somem ${arquivo.equipe ? `para todo mundo em ${arquivo.equipe}` : "deste celular"}. Não dá para desfazer.`}
        </Texto>
        <NaoGuardou falha={folha.falha} />
        <View style={estilos.botoes}>
          <Botao tipo="definitivo" aoTocar={() => seNaoForEco(() => void gravar(apagar))}>
            Apagar para sempre
          </Botao>
          <Botao
            key="voltar"
            tipo="secundario"
            comFoco
            aoTocar={() => seNaoForEco(() => perguntar({ pergunta: "arquivar" }))}
          >
            Voltar
          </Botao>
        </View>
      </Gaveta>
    );
  }
  const continua = folha.uso === "em treino" ? ", mas continua abrindo pelos treinos" : "";
  return (
    <Gaveta titulo="Arquivar tática?" comFechar aoFechar={fechar}>
      <Texto tamanho={16} style={estilos.explicacao}>
        {`Ela sai da lista${arquivo.equipe ? " de toda a equipe" : ""}${continua}. Para trazer de volta, abra o filtro e toque em Arquivadas.`}
      </Texto>
      <NaoGuardou falha={folha.falha} />
      <View style={estilos.botoes}>
        <Botao aoTocar={() => seNaoForEco(() => void gravar(arquivar))}>Arquivar</Botao>
        {minha && folha.uso === "nenhum" && (
          <Botao
            key="apagar"
            tipo="perigo"
            comFoco={jaQuisApagar}
            aoTocar={() => seNaoForEco(() => perguntar({ pergunta: "apagar" }))}
          >
            Apagar para sempre
          </Botao>
        )}
      </View>
    </Gaveta>
  );
}

const estilos = StyleSheet.create({
  explicacao: { lineHeight: 23.2 },
  botoes: { gap: 10 },
});
