import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { NaoSubiu } from "@/infraestrutura/equipe/recusa";
import { enderecarFim, JanelaDaRecusa } from "../lugar/JanelaDaRecusa";
import type { useGravacao } from "./useGravacao";

type Gravacao = ReturnType<typeof useGravacao>;
type Props = {
  gravacao: Gravacao;
  /** O que se perde ao sair. */
  perda: () => string;
};

/** O que aparece entre pedir para sair e estar salvo. A falha fala mais alto que a pergunta. */
export function JanelasDaGravacao({ gravacao, perda }: Props) {
  const { falhou } = gravacao;
  if (falhou instanceof NaoSubiu) return <NaoFoiParaAEquipe gravacao={gravacao} falha={falhou} />;
  if (falhou) return <NaoSalvou gravacao={gravacao} falha={falhou} />;
  if (gravacao.saindo) return <SairSemSalvar gravacao={gravacao} perda={perda()} />;
  return null;
}

function NaoFoiParaAEquipe({ gravacao, falha }: { gravacao: Gravacao; falha: NaoSubiu }) {
  return (
    <JanelaDaRecusa
      falha={falha}
      aoTentar={gravacao.tentarDeNovo}
      aoContinuar={gravacao.ficar}
      aoTerminar={(fim) => {
        gravacao.liberar();
        router.dismissTo(enderecarFim(fim));
      }}
    />
  );
}

function SairSemSalvar({ gravacao, perda }: { gravacao: Gravacao; perda: string }) {
  const { salvarESair, ficar, descartar } = gravacao;
  return (
    <Gaveta titulo="Sair sem salvar?" apoio={perda} aoFechar={ficar}>
      <View style={estilos.pilha}>
        <Botao aoTocar={salvarESair}>Salvar e sair</Botao>
        <Botao tipo="secundario" aoTocar={ficar}>
          Continuar editando
        </Botao>
        <Botao tipo="perigo" aoTocar={descartar}>
          Descartar mudanças
        </Botao>
      </View>
    </Gaveta>
  );
}

const CONSELHO = {
  "sem espaço": "O aparelho está sem espaço. Libere espaço e tente de novo.",
  ilegível: "O que está guardado no aparelho não abre, e salvar por cima o apagaria.",
  "sem saber": "Tente de novo.",
};

type Falha = { gravacao: Gravacao; falha: keyof typeof CONSELHO };

function NaoSalvou({ gravacao: { tentarDeNovo, ficar }, falha }: Falha) {
  // "Salvar tática" fica onde nasce "Continuar editando": o toque duplo fecharia sem ninguém ler.
  const { ehEco } = useEcoDoToque(true);
  const adiantaTentar = falha !== "ilegível";
  return (
    <Gaveta
      titulo="Não foi possível salvar"
      apoio={`${CONSELHO[falha]} Se sair agora, você perde as mudanças.`}
      aoFechar={ficar}
    >
      <View style={estilos.pilha}>
        {adiantaTentar && <Botao aoTocar={() => !ehEco() && tentarDeNovo()}>Tentar de novo</Botao>}
        <Botao
          tipo={adiantaTentar ? "secundario" : "principal"}
          aoTocar={() => !ehEco() && ficar()}
        >
          Continuar editando
        </Botao>
      </View>
    </Gaveta>
  );
}

const estilos = StyleSheet.create({ pilha: { gap: 10 } });
