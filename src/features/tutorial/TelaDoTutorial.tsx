import { router } from "expo-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { BotaoDoTopo, Topo } from "@/compartilhado/controles/Topo";
import { esperarOEco } from "@/compartilhado/controles/useEcoDoToque";
import type { Guia, Modo, Tarefa } from "@/compartilhado/guia";
import type { Desenho, Posicao } from "@/dominio/jogada/jogada";
import {
  guardarPosicaoEscolhida,
  lerPosicaoEscolhida,
} from "@/infraestrutura/aparelho/posicaoEscolhida";
import {
  lerParada,
  marcarTutorial,
  type Parada,
  type ParteDoTutorial,
} from "@/infraestrutura/aparelho/tutorial";
import { EstudoFeito, TelaDeEstudoFeito } from "./EstudoFeito";
import { explicarResposta, INICIO_DE_ASSISTIR, LICOES_DO_TREINO, PERGUNTA } from "./frases";
import { PARTES, RESUMO } from "./partes";
import { PassoMontado, type Guardar } from "./PassoMontado";
import { QualPosicao } from "./QualPosicao";
import { INICIO, TATICA_DO_TUTORIAL } from "./tatica";

/** Quem é do gol, ou ainda não sabe, segue por ela. */
const SEM_POSICAO: Posicao = "E";
/** Quem recebe o passe na parte de criar. A bola começa com F. */
const RECEBE: Posicao = "D";

/** Assistir e treinar são as telas de estudar uma tática; criar é o editor. Quem as traz é a rota. */
type Telas = {
  estudar: (guia: Guia) => ReactNode;
  criar: (tarefa: Tarefa) => ReactNode;
};

type Props = Telas & {
  /** Começa do começo, mesmo para quem parou no meio. */
  recomecar: boolean;
  guardar?: Guardar;
};

/** `posicao` é a que a pessoa tem no app. */
type Quem = Pick<Parada, "semPosicao"> & { posicao: Posicao | null };
type Comeco = Parada & Quem;
const DO_COMECO: Parada = { onde: null, semPosicao: false };

/** Abre na parte em que a pessoa parou, ou no começo. */
export function TelaDoTutorial({ recomecar, ...resto }: Props) {
  const [comeco, setComeco] = useState<Comeco | null>(null);
  useEffect(() => {
    let ativo = true;
    void Promise.all([lerParada(), lerPosicaoEscolhida()]).then(([parada, posicao]) => {
      const { onde, semPosicao } = recomecar ? DO_COMECO : parada;
      // Só vale ao abrir: depois, quem manda é o que a pessoa faz aqui.
      if (ativo) setComeco((atual) => atual ?? { onde, semPosicao, posicao });
    });
    return () => {
      ativo = false;
    };
  }, [recomecar]);
  return comeco ? <Percurso comeco={comeco} {...resto} /> : <View />;
}

/** Em que tela a pessoa está, e o que ela traz da anterior. */
type Etapa =
  | { tela: "posicao" }
  | { tela: "estudo"; modo: Modo; comFoco: boolean }
  /** Só para quem recarrega no fim de Treinar: senão, quem mostra esse fim é a tela de treinar. */
  | { tela: "estudou" }
  | { tela: "criar"; comFoco: boolean }
  | { tela: "fim"; desenho: Desenho; comFoco: boolean };

const ONDE_SEGUIR: Record<NonNullable<Parada["onde"]>, Etapa> = {
  assistir: { tela: "estudo", modo: "aprender", comFoco: false },
  treinar: { tela: "estudo", modo: "treinar", comFoco: false },
  estudou: { tela: "estudou" },
  criar: { tela: "criar", comFoco: false },
  // O passo que não foi guardado não volta: monta-se outro.
  feito: { tela: "criar", comFoco: false },
};

function Percurso({
  comeco,
  estudar,
  criar,
  guardar,
}: Omit<Props, "recomecar"> & { comeco: Comeco }) {
  const [etapa, setEtapa] = useState<Etapa>(
    comeco.onde ? ONDE_SEGUIR[comeco.onde] : { tela: "posicao" },
  );
  /** Quem seguiu sem dizer a posição fica assim até o fim, mesmo que tenha uma no app. */
  const [{ posicao, semPosicao }, setQuem] = useState<Quem>(comeco);
  const voce = (semPosicao ? null : posicao) ?? SEM_POSICAO;
  const saindo = useRef(false);

  /** Onde a pessoa parou já está guardado: cada parte se marca ao começar. */
  function sair() {
    if (saindo.current) return;
    saindo.current = true;
    void esperarOEco().then(() => router.dismissTo("/"));
  }

  function comecar(escolhida: Posicao | null, comFoco: boolean) {
    if (escolhida) void guardarPosicaoEscolhida(escolhida);
    const quem = { posicao: escolhida, semPosicao: escolhida === null };
    setQuem(quem);
    marcarTutorial("assistir", quem);
    // Quem recarregar daqui para a frente continua, e não recomeça.
    router.setParams({ recomecar: undefined });
    setEtapa({ tela: "estudo", modo: "aprender", comFoco });
  }

  function irCriar(comFoco: boolean) {
    marcarTutorial("criar", { semPosicao });
    setEtapa({ tela: "criar", comFoco });
  }

  const topo = (parte: ParteDoTutorial, podeSair = true) => (
    <Topo
      volta={null}
      titulo={PARTES[parte].nome}
      apoio={`Como usar · parte ${PARTES[parte].numero} de 3`}
      acao={podeSair && <BotaoDoTopo aoTocar={sair}>Sair</BotaoDoTopo>}
    />
  );

  switch (etapa.tela) {
    case "posicao":
      return (
        <QualPosicao
          topo={
            <Topo
              volta={null}
              titulo="Como usar"
              apoio={RESUMO}
              acao={<BotaoDoTopo aoTocar={sair}>Sair</BotaoDoTopo>}
            />
          }
          posicao={comeco.posicao}
          aoComecar={comecar}
        />
      );
    case "estudo":
      return estudar({
        modo: etapa.modo,
        comFoco: etapa.comFoco,
        posicao: voce,
        topo: (modo) => topo(modo === "aprender" ? "assistir" : "treinar"),
        inicio: INICIO_DE_ASSISTIR,
        pergunta: PERGUNTA,
        explicar: explicarResposta,
        explicacoes: LICOES_DO_TREINO,
        aoTreinar: () => marcarTutorial("treinar", { semPosicao }),
        aoAcabar: () => marcarTutorial("estudou", { semPosicao }),
        fim: (peloTeclado) => (
          <EstudoFeito comFoco={peloTeclado} aoCriar={() => irCriar(peloTeclado)} aoSair={sair} />
        ),
      });
    case "estudou":
      return (
        <TelaDeEstudoFeito topo={topo("treinar")} voce={voce} aoCriar={irCriar} aoSair={sair} />
      );
    case "criar":
      return criar({
        topo: topo("criar"),
        inicio: INICIO,
        voce,
        rumo: TATICA_DO_TUTORIAL.variantes[0].desenho.passos[0]!.movimentos[voce]!.ate,
        recebe: RECEBE,
        comFoco: etapa.comFoco,
        aoConcluir(desenho, comFoco) {
          marcarTutorial("feito", { semPosicao });
          setEtapa({ tela: "fim", desenho, comFoco });
        },
      });
    case "fim":
      return (
        <PassoMontado
          topo={topo("criar", false)}
          desenho={etapa.desenho}
          voce={voce}
          guardar={guardar}
          comFoco={etapa.comFoco}
          aoSair={sair}
        />
      );
  }
}
