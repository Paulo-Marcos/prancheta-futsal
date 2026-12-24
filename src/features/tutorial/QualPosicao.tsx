import { useState, type ReactNode } from "react";
import { StyleSheet } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { EscolhaDePosicao } from "@/compartilhado/controles/SeletorDePosicao";
import { usePeloTeclado } from "@/compartilhado/controles/usePeloTeclado";
import { NOME_DA_POSICAO, POSICOES, type Posicao } from "@/dominio/jogada/jogada";
import { Assunto } from "./Assunto";
import { TelaComQuadra } from "./TelaComQuadra";
import { EQUIPE } from "./tatica";

type Props = {
  topo: ReactNode;
  /** A que a pessoa já tem no app. */
  posicao: Posicao | null;
  /** Nula para quem é do gol ou ainda não sabe. */
  aoComecar: (posicao: Posicao | null, peloTeclado: boolean) => void;
};

export function QualPosicao({ topo, posicao, aoComecar }: Props) {
  const [escolhida, setEscolhida] = useState(posicao);
  const { peloTeclado, ouvir } = usePeloTeclado();
  return (
    <TelaComQuadra
      topo={topo}
      desenho={EQUIPE}
      voce={escolhida}
      rotulo={
        escolhida
          ? `A equipe em quadra. Você é ${escolhida}, ${NOME_DA_POSICAO[escolhida]}.`
          : "A equipe em quadra."
      }
      ouvir={ouvir}
    >
      <Assunto
        titulo="Em que posição você joga?"
        texto={
          escolhida ? "Você é a peça amarela na quadra." : "Você será a peça amarela na quadra."
        }
      />
      <EscolhaDePosicao
        rotulo="Em que posição você joga?"
        posicoes={POSICOES}
        escolhida={escolhida}
        aoEscolher={setEscolhida}
        grande
      />
      <Botao
        porQueNao={escolhida ? undefined : "Escolha antes a sua posição."}
        aoTocar={() => aoComecar(escolhida, peloTeclado)}
      >
        Começar
      </Botao>
      <Botao tipo="texto" aoTocar={() => aoComecar(null, peloTeclado)} style={estilos.semPosicao}>
        Sou goleiro ou ainda não sei
      </Botao>
    </TelaComQuadra>
  );
}

const estilos = StyleSheet.create({ semPosicao: { marginTop: -4 } });
