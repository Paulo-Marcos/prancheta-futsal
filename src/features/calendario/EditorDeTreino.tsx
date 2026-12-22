import { useRef, useState, type ComponentRef } from "react";
import type { TextInput } from "react-native";
import { JanelasDaGravacao } from "@/compartilhado/gravacao/JanelasDaGravacao";
import { useGravacao, type Resultado } from "@/compartilhado/gravacao/useGravacao";
import type { Tatica } from "@/dominio/tatica/tatica";
import type { Dia } from "@/dominio/treino/dia";
import { colocarTaticas } from "@/dominio/treino/roteiro";
import {
  acharFaltas,
  arrematarTreino,
  estaCompleto,
  mudouTreino,
  type Treino,
} from "@/dominio/treino/treino";
import { EtapaDasTaticas } from "./EtapaDasTaticas";
import { EtapaDoRoteiro } from "./EtapaDoRoteiro";
import { EtapaDosDados } from "./EtapaDosDados";
import type { Etapa, Folha } from "./etapas";
import type { Volta } from "@/compartilhado/controles/Topo";

type Props = {
  treino: Treino;
  novo: boolean;
  /** Por onde começar. Voltar dela sai do editor. */
  etapaInicial?: Etapa;
  hoje: Dia;
  /** Os já marcados, para o calendário da escolha do dia. */
  treinos: readonly Treino[];
  taticas: readonly Tatica[];
  volta: Volta;
  /** Diz se guardou. */
  aoSalvar: (treino: Treino) => Promise<boolean>;
  aoConcluir: () => void;
};

/**
 * Dados, roteiro e escolha de táticas são etapas de um rascunho só: voltar de uma leva à anterior, e
 * nada é gravado até "Salvar treino".
 */
export function EditorDeTreino(props: Props) {
  const { treino: original, novo, etapaInicial = "dados", hoje, treinos, taticas } = props;
  const { volta, aoSalvar, aoConcluir } = props;
  const [treino, setTreino] = useState(original);
  const [etapa, setEtapa] = useState<Etapa | "taticas">(etapaInicial);
  const [folha, setFolha] = useState<Folha>(null);
  const [conferido, setConferido] = useState(false);
  const [recuou, setRecuou] = useState(false);
  const campoDoFoco = useRef<ComponentRef<typeof TextInput>>(null);
  const campoDoLocal = useRef<ComponentRef<typeof TextInput>>(null);

  const mudou = mudouTreino(original, treino);
  const gravacao = useGravacao({ valor: treino, mudou, gravar, aoConcluir, recuar: recuo() });

  /** O que a seta do topo e o voltar do aparelho fecham antes de sair do editor. */
  function recuo(): (() => void) | undefined {
    if (folha !== null) return () => setFolha(null);
    if (etapa === "taticas") return () => setEtapa("roteiro");
    if (etapa === etapaInicial || etapa === "dados") return undefined;
    return () => {
      setRecuou(true);
      setEtapa("dados");
    };
  }

  async function gravar(): Promise<Resultado> {
    if (!conferir()) return "falta";
    return (await aoSalvar(arrematarTreino(treino))) ? "guardou" : "recusou";
  }

  /** Mostra o que falta e leva até lá. */
  function conferir(): boolean {
    if (estaCompleto(treino)) return true;
    setConferido(true);
    setEtapa("dados");
    const { foco, local } = acharFaltas(treino);
    if (foco) campoDoFoco.current?.focus();
    else if (local) campoDoLocal.current?.focus();
    return false;
  }

  return (
    <>
      {etapa === "dados" && (
        <EtapaDosDados
          treino={treino}
          novo={novo}
          hoje={hoje}
          treinos={treinos}
          faltas={conferido ? acharFaltas(treino) : null}
          campoDoFoco={campoDoFoco}
          campoDoLocal={campoDoLocal}
          volta={volta}
          comFoco={recuou}
          folha={folha}
          aoAbrirFolha={setFolha}
          aoMudar={setTreino}
          aoSalvar={gravacao.concluir}
          aoSeguir={() => conferir() && setEtapa("roteiro")}
        />
      )}
      {etapa === "roteiro" && (
        <EtapaDoRoteiro
          treino={treino}
          taticas={taticas}
          volta={etapaInicial === "roteiro" ? volta : { ...volta, nome: "Voltar para os dados" }}
          folha={folha}
          aoAbrirFolha={setFolha}
          aoMudar={setTreino}
          aoEscolherTaticas={() => setEtapa("taticas")}
          aoSalvar={gravacao.concluir}
        />
      )}
      {etapa === "taticas" && (
        <EtapaDasTaticas
          taticas={taticas}
          roteiro={treino.roteiro}
          volta={{ ...volta, nome: "Voltar para o roteiro" }}
          aoColocar={(escolhas) => {
            setTreino({ ...treino, roteiro: colocarTaticas(treino.roteiro, escolhas) });
            setEtapa("roteiro");
          }}
        />
      )}
      <JanelasDaGravacao
        gravacao={gravacao}
        perda={() =>
          novo
            ? "Este treino ainda não foi salvo."
            : `As mudanças em ${original.foco} ainda não foram salvas.`
        }
      />
    </>
  );
}
