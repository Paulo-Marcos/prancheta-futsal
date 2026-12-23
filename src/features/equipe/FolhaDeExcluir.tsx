import { useEffect, useState } from "react";
import { buscarPacote } from "@/compartilhado/lugar/pacote";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import type { Equipe } from "@/dominio/equipe/equipe";
import { repeteONome, type OQueTem } from "@/dominio/equipe/exclusao";
import { Etapa } from "./Etapa";
import { dizerOQueSeApaga } from "./frases";
import { equipesDe } from "./lerMinhaEquipe";
import { Pergunta } from "./Pergunta";
import { useEnvio, type Reler } from "./useEnvio";
import { usePendentes } from "./usePendentes";

type Props = { pessoaId: string; equipe: Equipe; reler: Reler; aoFechar: () => void };

/** Apaga a equipe de todo mundo. Quem não está só escreve o nome dela antes. */
export function FolhaDeExcluir(props: Props) {
  const { pessoaId, equipe, aoFechar } = props;
  const contagem = useContagem(pessoaId, equipe.id);
  return (
    <Gaveta titulo={`Excluir ${equipe.nome}?`} comFechar aoFechar={aoFechar}>
      {contagem === "contando" ? (
        <Carregando texto="Vendo o que tem na equipe…" />
      ) : (
        <Etapa key="contou">
          <Confirmacao {...props} tem={contagem} />
        </Etapa>
      )}
    </Gaveta>
  );
}

/** Nula quando o banco não respondeu: a tela pergunta sem inventar número. */
function useContagem(pessoaId: string, equipeId: string): OQueTem | "contando" | null {
  const [contagem, setContagem] = useState<OQueTem | "contando" | null>("contando");
  useEffect(() => {
    let vale = true;
    void equipesDe(pessoaId)
      .contarOQueTem(equipeId)
      .then((resposta) => {
        if (vale) setContagem("valor" in resposta ? resposta.valor : null);
      });
    return () => void (vale = false);
  }, [pessoaId, equipeId]);
  return contagem;
}

function Confirmacao(props: Props & { tem: OQueTem | null }) {
  const { pessoaId, equipe, tem, reler, aoFechar } = props;
  const envio = useEnvio(reler);
  const { alvos, avisos } = usePendentes(pessoaId, [equipe]).acharPendentes(equipe);
  const [escrito, setEscrito] = useState("");
  const [falta, setFalta] = useState(false);
  const sozinho = (tem?.pessoas ?? equipe.membros.length) === 1;

  function confirmar() {
    if (!sozinho && !repeteONome(equipe.nome, escrito)) return setFalta(true);
    const { excluir, excluirSozinho } = equipesDe(pessoaId);
    void envio.enviar(
      () => (sozinho ? excluirSozinho : excluir)(equipe.id),
      async () => {
        await (await buscarPacote()).deixarEquipe({ equipeId: equipe.id, pessoaId }, alvos);
        aoFechar();
      },
    );
  }

  return (
    <Pergunta
      textos={[dizerOQueSeApaga(tem, sozinho), ...avisos]}
      falha={envio.falha}
      confirmar={{
        nome: envio.enviando ? "Excluindo…" : "Excluir equipe",
        tipo: "definitivo",
        aoTocar: confirmar,
      }}
      aoVoltar={aoFechar}
    >
      {!sozinho && (
        <CampoDeTexto
          rotulo="Para confirmar, escreva o nome da equipe"
          value={escrito}
          onChangeText={(texto) => {
            setEscrito(texto);
            setFalta(false);
          }}
          autoCorrect={false}
          erro={falta ? `Escreva ${equipe.nome}.` : null}
        />
      )}
    </Pergunta>
  );
}
