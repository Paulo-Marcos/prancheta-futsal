import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo } from "@/compartilhado/controles/Topo";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { alturas, cores } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";
import { Aprender } from "./Aprender";
import type { PropsDasOpcoes } from "./Opcoes";
import { Treinar } from "./Treinar";
import { usePosicaoEscolhida } from "./usePosicaoEscolhida";

type Modo = "aprender" | "treinar";
/** Como se entra num modo: em que passo, e se o foco vai junto. */
type Entrada = { modo: Modo; passo: number; comFoco: boolean };

type Props = {
  tatica: Tatica;
  /** A pessoa criou esta tática e pode mudá-la. */
  editavel?: boolean;
  /** Sem isto, abre na principal. */
  varianteInicial?: string;
  /** Quem veio pelo teclado segue do botão principal. */
  comFoco?: boolean;
  /** Presente na que chegou por link e ainda não é da pessoa. */
  guardar?: PropsDasOpcoes["guardar"];
};

/**
 * Cabe inteira na tela, sem rolar: a quadra fica com a altura que o painel deixa. A variante e a
 * posição valem para os dois modos: treina-se o que se acabou de ver.
 */
export function TelaDaTatica(props: Props) {
  const { tatica, editavel = false, varianteInicial, guardar } = props;
  const margens = useSafeAreaInsets();
  const [entrada, setEntrada] = useState<Entrada>({
    modo: "aprender",
    passo: 0,
    comFoco: props.comFoco ?? false,
  });
  const [varianteId, setVarianteId] = useState(varianteInicial ?? tatica.variantes[0].id);
  const [posicao, escolherPosicao] = usePosicaoEscolhida();
  const variante = tatica.variantes.find(({ id }) => id === varianteId) ?? tatica.variantes[0];
  const { modo, passo, comFoco } = entrada;

  const abrir = (novo: Modo, noPasso = 0, levarFoco = false) =>
    setEntrada({ modo: novo, passo: noPasso, comFoco: levarFoco });

  const opcoes = {
    tatica,
    variante,
    aoEscolherVariante: setVarianteId,
    aoEscolherPosicao: escolherPosicao,
    editavel,
    guardar,
  };

  return (
    <View style={estilos.tela}>
      <Coluna style={{ backgroundColor: cores.cartao, paddingBottom: margens.bottom }}>
        <Topo
          titulo={tatica.nome}
          apoio={variante.nome}
          acao={<TrocaDeModo modo={modo} aoTrocar={abrir} />}
        />
        {/* Só rola numa tela baixa demais para a quadra, como a do celular deitado. */}
        <ScrollView contentContainerStyle={estilos.conteudo} bounces={false}>
          {modo === "treinar" && posicao !== null ? (
            <Treinar
              {...opcoes}
              posicao={posicao}
              comFoco={comFoco}
              aoRever={(rever, peloTeclado) => abrir("aprender", rever, peloTeclado)}
            />
          ) : (
            <Aprender
              {...opcoes}
              posicao={posicao}
              passoInicial={passo}
              comFoco={comFoco}
              aoTreinar={(peloTeclado) => abrir("treinar", 0, peloTeclado)}
            />
          )}
        </ScrollView>
      </Coluna>
    </View>
  );
}

/** Um botão só, com o nome do outro modo. */
function TrocaDeModo({ modo, aoTrocar }: { modo: Modo; aoTrocar: (modo: Modo) => void }) {
  const { marcarMudanca, ehEco } = useEcoDoToque();
  const outro = modo === "aprender" ? "treinar" : "aprender";

  function trocar() {
    // O nome troca debaixo do dedo: um toque duplo voltaria para onde estava.
    if (ehEco()) return;
    marcarMudanca();
    aoTrocar(outro);
  }

  return (
    <Pressable role="button" onPress={trocar} style={estilos.modo}>
      <Texto peso={700} cor={cores.marinho}>
        {outro === "treinar" ? "Treinar" : "Aprender"}
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flexGrow: 1 },
  modo: {
    minHeight: alturas.toque,
    paddingHorizontal: 16,
    borderRadius: 12,
    justifyContent: "center",
    backgroundColor: cores.cartao,
  },
});
