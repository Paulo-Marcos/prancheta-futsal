import { useRef, useState, type ComponentRef } from "react";
import type { TextInput } from "react-native";
import { JanelasDaGravacao } from "@/compartilhado/gravacao/JanelasDaGravacao";
import { useGravacao, type Resultado } from "@/compartilhado/gravacao/useGravacao";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import type { GuardaDoRascunho } from "@/compartilhado/lugar/useGuarda";
import { tirarArquivadas } from "@/dominio/tatica/lista";
import type { Tatica } from "@/dominio/tatica/tatica";
import type { Dia } from "@/dominio/treino/dia";
import { colocarTaticas, type Escolha } from "@/dominio/treino/roteiro";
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
  /** O que a pessoa já tinha mudado nele e não chegou à equipe: a edição continua daqui. */
  rascunho?: Treino;
  /** Presente na equipe: cada mudança já fica no aparelho. */
  guarda?: GuardaDoRascunho<Treino>;
  /** Por onde começar. Voltar dela sai do editor. */
  etapaInicial?: Etapa;
  hoje: Dia;
  /** Os já marcados, para o calendário da escolha do dia. */
  treinos: readonly Treino[];
  taticas: readonly Tatica[];
  /** As que não se escolhem mais. As que já estão no roteiro continuam nele. */
  arquivadas?: ReadonlySet<string>;
  volta: Volta;
  /** Diz se guardou. */
  aoSalvar: (treino: Treino) => Promise<boolean>;
  aoConcluir: () => void;
};

const NENHUMA: ReadonlySet<string> = new Set();

/**
 * Dados, roteiro e escolha de táticas são etapas de um rascunho só: voltar de uma leva à anterior, e
 * nada é gravado até "Salvar treino".
 */
export function EditorDeTreino(props: Props) {
  const { treino: original, novo, etapaInicial = "dados", hoje, treinos, taticas } = props;
  const { rascunho, guarda, arquivadas = NENHUMA, volta, aoSalvar, aoConcluir } = props;
  const [treino, setTreino] = useState(rascunho ?? original);
  const [etapa, setEtapa] = useState<Etapa | "taticas">(etapaInicial);
  const [folha, setFolha] = useState<Folha>(null);
  const [conferido, setConferido] = useState(false);
  const [recuou, setRecuou] = useState(false);
  /** As táticas marcadas e ainda não colocadas: também se perdem ao sair. */
  const [marcadas, setMarcadas] = useState<Escolha[]>([]);
  const { marcarMudanca, ehEco } = useEcoDoToque();
  const campoDoFoco = useRef<ComponentRef<typeof TextInput>>(null);
  const campoDoLocal = useRef<ComponentRef<typeof TextInput>>(null);

  const mudou = rascunho !== undefined || mudouTreino(original, treino) || marcadas.length > 0;
  const recuar = recuo();
  const gravacao = useGravacao({
    valor: treino,
    mudou,
    gravar,
    aoConcluir,
    recuar,
    rascunho: guarda,
  });

  /** O que o voltar do aparelho e a seta das etapas de dentro fecham antes de sair do editor. */
  function recuo(): (() => void) | undefined {
    if (folha !== null) return () => mudarFolha(null);
    if (etapa === "taticas" && marcadas.length > 0) return () => setFolha("marcadas");
    if (etapa === "taticas") return () => setEtapa("roteiro");
    if (etapa === etapaInicial || etapa === "dados") return undefined;
    return () => {
      setRecuou(true);
      setEtapa("dados");
    };
  }

  /** Fechar uma folha descobre os botões que ela cobria: o segundo toque de um toque duplo não vale. */
  function mudarFolha(nova: Folha) {
    if (nova === null) marcarMudanca();
    else if (ehEco()) return;
    setFolha(nova);
  }

  /** Volta ao roteiro com o que foi marcado, ou sem nada. */
  function encerrarEscolha(colocadas: readonly Escolha[]) {
    marcarMudanca();
    if (colocadas.length > 0) {
      setTreino({ ...treino, roteiro: colocarTaticas(treino.roteiro, colocadas) });
    }
    setMarcadas([]);
    setFolha(null);
    setEtapa("roteiro");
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

  /** Dentro do editor, a seta volta uma etapa sem passar pelo endereço, que é o mesmo em todas. */
  const voltarPara = (etapaAnterior: string): Volta => ({
    nome: `Voltar para ${etapaAnterior}`,
    aoTocar: () => recuar?.(),
  });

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
          aoMudarFolha={mudarFolha}
          aoMudar={setTreino}
          salvando={gravacao.salvando}
          aoSalvar={gravacao.concluir}
          aoSeguir={() => !ehEco() && conferir() && setEtapa("roteiro")}
        />
      )}
      {etapa === "roteiro" && (
        <EtapaDoRoteiro
          treino={treino}
          taticas={taticas}
          volta={etapaInicial === "roteiro" ? volta : voltarPara("os dados")}
          folha={folha}
          aoMudarFolha={mudarFolha}
          aoMudar={setTreino}
          aoEscolherTaticas={() => !ehEco() && setEtapa("taticas")}
          salvando={gravacao.salvando}
          aoSalvar={gravacao.concluir}
        />
      )}
      {etapa === "taticas" && (
        <EtapaDasTaticas
          taticas={tirarArquivadas(taticas, arquivadas)}
          roteiro={treino.roteiro}
          escolhas={marcadas}
          aoMarcar={setMarcadas}
          volta={voltarPara("o roteiro")}
          perguntando={folha === "marcadas"}
          aoFicar={() => setFolha(null)}
          aoEncerrar={encerrarEscolha}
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
