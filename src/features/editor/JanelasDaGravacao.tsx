import { StyleSheet, View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import type { useGravacao } from "./useGravacao";

type Gravacao = ReturnType<typeof useGravacao>;
type Props = {
  gravacao: Gravacao;
  /** O que se perde ao sair. */
  perda: () => string;
};

/** O que aparece entre pedir para sair e estar salvo. A falha fala mais alto que a pergunta. */
export function JanelasDaGravacao({ gravacao, perda }: Props) {
  if (gravacao.falhou) return <NaoSalvou gravacao={gravacao} />;
  if (gravacao.saindo) return <SairSemSalvar gravacao={gravacao} perda={perda()} />;
  return null;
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

function NaoSalvou({ gravacao: { falhou, tentarDeNovo, ficar } }: { gravacao: Gravacao }) {
  // "Salvar tática" fica onde nasce "Continuar editando": o toque duplo fecharia sem ninguém ler.
  const { ehEco } = useEcoDoToque(true);
  const conselho =
    falhou === "sem espaço"
      ? "O aparelho está sem espaço. Libere espaço e tente de novo."
      : "Tente de novo.";
  return (
    <Gaveta
      titulo="Não foi possível salvar"
      apoio={`${conselho} Se sair agora, você perde as mudanças.`}
      aoFechar={ficar}
    >
      <View style={estilos.pilha}>
        <Botao aoTocar={() => !ehEco() && tentarDeNovo()}>Tentar de novo</Botao>
        <Botao tipo="secundario" aoTocar={() => !ehEco() && ficar()}>
          Continuar editando
        </Botao>
      </View>
    </Gaveta>
  );
}

const estilos = StyleSheet.create({ pilha: { gap: 10 } });
