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
  lerTutorial,
  marcarTutorial,
  type ParteDoTutorial,
} from "@/infraestrutura/aparelho/tutorial";
import { EstudoFeito } from "./EstudoFeito";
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

type Comeco = { parte: ParteDoTutorial | null; posicao: Posicao | null };

/** Abre na parte em que a pessoa parou, ou no começo. */
export function TelaDoTutorial({ recomecar, ...resto }: Props) {
  const [comeco, setComeco] = useState<Comeco | null>(null);
  useEffect(() => {
    let ativo = true;
    void Promise.all([lerTutorial(), lerPosicaoEscolhida()]).then(([tutorial, posicao]) => {
      const parou = !recomecar && tutorial !== "novo" && tutorial !== "fora";
      // Só vale ao abrir: depois, quem manda é o que a pessoa faz aqui.
      if (ativo) setComeco((atual) => atual ?? { parte: parou ? tutorial : null, posicao });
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
  | { tela: "criar"; comFoco: boolean }
  | { tela: "fim"; desenho: Desenho; comFoco: boolean };

const ETAPA_DA_PARTE: Record<ParteDoTutorial, Etapa> = {
  assistir: { tela: "estudo", modo: "aprender", comFoco: false },
  treinar: { tela: "estudo", modo: "treinar", comFoco: false },
  criar: { tela: "criar", comFoco: false },
};

function Percurso({
  comeco,
  estudar,
  criar,
  guardar,
}: Omit<Props, "recomecar"> & { comeco: Comeco }) {
  const [etapa, setEtapa] = useState<Etapa>(
    comeco.parte ? ETAPA_DA_PARTE[comeco.parte] : { tela: "posicao" },
  );
  const [voce, setVoce] = useState(comeco.posicao ?? SEM_POSICAO);
  const saindo = useRef(false);

  /** Onde a pessoa parou já está guardado: cada parte se marca ao começar. */
  function sair() {
    if (saindo.current) return;
    saindo.current = true;
    void esperarOEco().then(() => router.dismissTo("/"));
  }

  function comecar(posicao: Posicao | null, comFoco: boolean) {
    if (posicao) void guardarPosicaoEscolhida(posicao);
    setVoce(posicao ?? SEM_POSICAO);
    marcarTutorial("assistir");
    // Quem recarregar daqui para a frente continua, e não recomeça.
    router.setParams({ recomecar: undefined });
    setEtapa({ tela: "estudo", modo: "aprender", comFoco });
  }

  function irCriar(comFoco: boolean) {
    marcarTutorial("criar");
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
        aoTreinar: () => marcarTutorial("treinar"),
        aoAcabar: () => marcarTutorial("feito"),
        fim: (peloTeclado) => (
          <EstudoFeito comFoco={peloTeclado} aoCriar={() => irCriar(peloTeclado)} aoSair={sair} />
        ),
      });
    case "criar":
      return criar({
        topo: topo("criar"),
        inicio: INICIO,
        voce,
        rumo: TATICA_DO_TUTORIAL.variantes[0].desenho.passos[0]!.movimentos[voce]!.ate,
        recebe: RECEBE,
        comFoco: etapa.comFoco,
        aoConcluir(desenho, comFoco) {
          marcarTutorial("feito");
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
