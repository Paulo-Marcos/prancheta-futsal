import type { ReactNode } from "react";
import { Botao } from "@/compartilhado/controles/Botao";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { usePeloTeclado } from "@/compartilhado/controles/usePeloTeclado";
import { NOME_DA_POSICAO, type Posicao } from "@/dominio/jogada/jogada";
import { Assunto } from "./Assunto";
import { TATICA_DO_TUTORIAL } from "./tatica";
import { TelaComQuadra } from "./TelaComQuadra";

type Props = {
  comFoco: boolean;
  aoCriar: () => void;
  aoSair: () => void;
};

/** Quem só quer estudar já pode parar aqui. */
export function EstudoFeito({ comFoco, aoCriar, aoSair }: Props) {
  // Nasce onde estava "Continuar".
  const { ehEco } = useEcoDoToque(true);
  return (
    <>
      <Assunto
        titulo="Você já sabe estudar uma tática"
        texto="Em Opções, dentro de cada tática, você troca de posição e de variante."
      />
      <Botao comFoco={comFoco} aoTocar={() => !ehEco() && aoCriar()}>
        Aprender a criar
      </Botao>
      <Botao tipo="secundario" aoTocar={() => !ehEco() && aoSair()}>
        Ver as táticas
      </Botao>
    </>
  );
}

type PropsDaTela = {
  topo: ReactNode;
  voce: Posicao;
  aoCriar: (peloTeclado: boolean) => void;
  aoSair: () => void;
};

/** O mesmo fim, para quem recarrega nele: a tela de treinar recomeçaria do primeiro passo. */
export function TelaDeEstudoFeito({ topo, voce, aoCriar, aoSair }: PropsDaTela) {
  const { peloTeclado, ouvir } = usePeloTeclado();
  return (
    <TelaComQuadra
      topo={topo}
      desenho={TATICA_DO_TUTORIAL.variantes[0].desenho}
      voce={voce}
      rotulo={`Você é ${voce}, ${NOME_DA_POSICAO[voce]}.`}
      comSetas={false}
      ouvir={ouvir}
    >
      <EstudoFeito comFoco={false} aoCriar={() => aoCriar(peloTeclado)} aoSair={aoSair} />
    </TelaComQuadra>
  );
}
