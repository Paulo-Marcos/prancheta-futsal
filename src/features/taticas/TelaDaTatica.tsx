import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo, type Volta } from "@/compartilhado/controles/Topo";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import type { Guia, Modo } from "@/compartilhado/guia";
import { useMedidaDaQuadra } from "@/compartilhado/quadra/MolduraDaQuadra";
import { alturas, cores } from "@/compartilhado/tema/tema";
import { parteDe } from "@/dominio/jogada/jogada";
import type { Tatica } from "@/dominio/tatica/tatica";
import { Aprender, cabecalhosDaVariante, TEXTO_DO_INICIO } from "./Aprender";
import type { Origem } from "./enderecarTatica";
import type { PropsDasOpcoes } from "./Opcoes";
import { alturaDaEtapa, LUGAR_DO_TEXTO, MedidorDeTextos } from "./TextoDoPasso";
import { Treinar } from "./Treinar";
import { usePainelDeOpcoes } from "./usePainelDeOpcoes";
import { usePosicaoEscolhida } from "./usePosicaoEscolhida";

/** Como se entra num modo: em que passo, e se o foco vai junto. */
type Entrada = { modo: Modo; passo: number; comFoco: boolean };

type Props = {
  tatica: Tatica;
  /** A pessoa criou esta tática e pode mudá-la. */
  editavel?: boolean;
  podeCopiar?: PropsDasOpcoes["podeCopiar"];
  aoLevar?: PropsDasOpcoes["aoLevar"];
  /** A que abre primeiro. Sem ela, ou se ela não existe mais, a principal. */
  varianteInicial?: string;
  /** Para onde a seta leva, quando não é a lista. */
  volta?: Volta;
  /** O que o endereço da edição leva, para a volta dela ser a mesma. */
  origem?: Origem;
  /** Quem veio pelo teclado segue do botão principal. */
  comFoco?: boolean;
  /** Ausente na que chegou por link e ainda não é da pessoa. */
  estudo?: PropsDasOpcoes["estudo"];
  /** Como `estudo`. */
  arquivo?: PropsDasOpcoes["arquivo"];
  /** Presente nela. */
  guardar?: PropsDasOpcoes["guardar"];
  /** Na equipe, enquanto o banco não guarda vídeo: não se oferece pôr um. */
  semVideo?: boolean;
  guia?: Guia;
};

/**
 * Cabe inteira na tela, sem rolar: a quadra fica com a altura que o painel deixa. A variante e a
 * posição valem para os dois modos: treina-se o que se acabou de ver.
 */
export function TelaDaTatica(props: Props) {
  const {
    tatica,
    editavel = false,
    podeCopiar,
    aoLevar,
    varianteInicial,
    volta,
    origem,
    estudo,
    arquivo,
    guardar,
    semVideo = false,
    guia,
  } = props;
  const margens = useSafeAreaInsets();
  const [entrada, setEntrada] = useState<Entrada>({
    modo: guia?.modo ?? "aprender",
    passo: 0,
    comFoco: guia?.comFoco ?? props.comFoco ?? false,
  });
  const [varianteId, setVarianteId] = useState(varianteInicial);
  const [escolhida, escolherPosicao] = usePosicaoEscolhida();
  const posicao = guia ? guia.posicao : escolhida;
  const painel = usePainelDeOpcoes();
  const quadra = useMedidaDaQuadra(parteDe(tatica.variantes[0].desenho));
  const variante = tatica.variantes.find(({ id }) => id === varianteId) ?? tatica.variantes[0];
  const { modo, passo, comFoco } = entrada;
  // Edita-se a variante que está na tela, que pode não ser mais a do endereço.
  const ida = varianteId ? { ...origem, variante: variante.id } : origem;

  // O que sobra embaixo da quadra vai para o texto, na medida do mais comprido da variante.
  const [textoMaisAlto, setTextoMaisAlto] = useState(0);
  const [tituloMaisAlto, setTituloMaisAlto] = useState(0);
  const { desenho } = variante;
  const cabecalhos = useMemo(() => cabecalhosDaVariante(desenho), [desenho]);
  const textos = desenho.passos.map(({ texto }) => texto);
  if (guia) textos.push(guia.inicio.texto, ...guia.explicacoes);
  else if (textos.length > 0) textos.push(variante.quandoUsar || TEXTO_DO_INICIO);
  const pedido = alturaDaEtapa(tituloMaisAlto, textoMaisAlto) - LUGAR_DO_TEXTO;
  const folga = Math.max(0, Math.min(quadra.sobra, pedido));

  const abrir = (novo: Modo, noPasso = 0, levarFoco = false) =>
    setEntrada({ modo: novo, passo: noPasso, comFoco: levarFoco });

  const opcoes = {
    painel,
    tatica,
    variante,
    aoEscolherVariante: setVarianteId,
    aoEscolherPosicao: escolherPosicao,
    editavel,
    podeCopiar,
    aoLevar,
    origem: ida,
    estudo,
    arquivo,
    guardar,
    medida: quadra,
    folga,
    guia,
  };

  return (
    <View style={estilos.tela}>
      <Coluna style={{ backgroundColor: cores.cartao, paddingBottom: margens.bottom }}>
        {guia ? (
          guia.topo(modo)
        ) : (
          <Topo
            titulo={tatica.nome}
            volta={volta}
            apoio={variante.nome}
            acao={<TrocaDeModo modo={modo} aoTrocar={abrir} />}
          />
        )}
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
              semVideo={semVideo}
              comFoco={comFoco}
              aoTreinar={(peloTeclado) => {
                guia?.aoTreinar();
                abrir("treinar", 0, peloTeclado);
              }}
            />
          )}
        </ScrollView>
        <MedidorDeTextos
          textos={textos}
          cabecalhos={cabecalhos}
          semAba={guia !== undefined}
          aoMedirTexto={setTextoMaisAlto}
          aoMedirCabecalho={setTituloMaisAlto}
        />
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
