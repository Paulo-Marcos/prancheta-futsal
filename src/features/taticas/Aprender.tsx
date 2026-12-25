import { router } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { StyleSheet, View } from "react-native";
import { BarrasDePasso } from "@/compartilhado/controles/BarrasDePasso";
import { Botao, BotaoDeIcone } from "@/compartilhado/controles/Botao";
import { Painel } from "@/compartilhado/controles/Painel";
import { PUXAVEL } from "@/compartilhado/controles/PainelLateral";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { usePeloTeclado } from "@/compartilhado/controles/usePeloTeclado";
import type { Guia } from "@/compartilhado/guia";
import type { MedidaDaQuadra } from "@/compartilhado/quadra/MolduraDaQuadra";
import { Quadra } from "@/compartilhado/quadra/Quadra";
import { DESTAQUE } from "@/compartilhado/tema/tema";
import { descreverAcao } from "@/dominio/jogada/acaoDaPosicao";
import { POSICOES, type Desenho, type Posicao } from "@/dominio/jogada/jogada";
import { BotaoDeVerTudo } from "./BotaoDeVerTudo";
import { BotaoDoInicio, escolherInicio } from "./BotaoDoInicio";
import { Opcoes, type PropsDasOpcoes } from "./Opcoes";
import { enderecarTatica } from "./enderecarTatica";
import { SemPassos } from "./SemPassos";
import { DicaDaEtapa, LUGAR_DO_TEXTO, type Cabecalho } from "./TextoDoPasso";
import { useReproducao } from "./useReproducao";

type Props = PropsDasOpcoes & {
  medida: MedidaDaQuadra;
  /** Quanto o painel cresce sobre a sobra da quadra, para o texto. */
  folga: number;
  /** Zero é a posição inicial. Quem vem rever um passo do treino abre nele. */
  passoInicial: number;
  /** Quem veio pelo teclado segue do botão principal. */
  comFoco: boolean;
  /** Ver `TelaDaTatica`. */
  semVideo: boolean;
  guia?: Guia;
  /** Leva a Treinar, com o foco junto se a pessoa usa o teclado. */
  aoTreinar: (peloTeclado: boolean) => void;
};

/** Largura da linha de botões, em pixels, em que "Primeiro passo", o nome mais largo, ainda cabe inteiro. */
const CABE = { comSeta: 318, semSeta: 294 };

export const TEXTO_DO_INICIO = "Veja onde cada um começa.";

/** O alto da dica: onde a pessoa está e o que ela faz ali. */
export function cabecalhoDoPasso(
  desenho: Desenho,
  passo: number,
  posicao: Posicao | null,
): Cabecalho {
  if (passo === 0) return { titulo: "Posição inicial" };
  return {
    titulo: `Passo ${passo} de ${desenho.passos.length}`,
    acao: posicao && descreverAcao(desenho, passo, posicao),
  };
}

/** Os de todas as posições, e não só da escolhida: trocar de posição não pode mexer na quadra. */
export function cabecalhosDaVariante(desenho: Desenho): Cabecalho[] {
  const todos = desenho.passos.flatMap((_, i) =>
    POSICOES.map((posicao) => cabecalhoDoPasso(desenho, i + 1, posicao)),
  );
  return [...new Map(todos.map((este) => [`${este.titulo} ${este.acao}`, este])).values()];
}

/** Abre pausada, na posição inicial: quem estuda decide quando a jogada anda. */
export function Aprender(props: Props) {
  const { medida, folga, passoInicial, comFoco, semVideo, guia, aoTreinar, ...opcoes } = props;
  const { tatica, variante, posicao, editavel, origem, guardar } = opcoes;
  const principal = useRef<ComponentRef<typeof View>>(null);
  const { desenho } = variante;
  const total = desenho.passos.length;
  const { passo, tocando, tempo, irPara, deslizarAte, avancar, reproduzirTudo } = useReproducao(
    total,
    passoInicial,
  );
  // Quem vem rever um passo, ver a que chegou por link ou do começo do tutorial acabou de tocar onde agora
  // está um botão.
  const { marcarMudanca, ehEco } = useEcoDoToque(
    passoInicial > 0 || guardar !== undefined || guia !== undefined,
  );
  const { peloTeclado, ouvir } = usePeloTeclado(comFoco);

  const noFim = passo === total;
  // Tocando sozinha, ela chega ao fim sem ninguém tocar: quem ia para o próximo passo sairia da tela.
  const { ehEco: acabouDeChegar } = useEcoDoToque(tocando && noFim);
  // Em tela estreita somem os ícones, nunca o nome: primeiro a seta, depois o de Ver tudo.
  const [larguraDaLinha, setLarguraDaLinha] = useState(Infinity);
  const { titulo, acao } = cabecalhoDoPasso(desenho, passo, posicao);
  const dica = dicaDaEtapa();
  // No início não há passo para onde voltar: o lugar fica para o que se vê antes de começar.
  const inicio = passo === 0 ? escolherInicio(tatica, editavel && !semVideo) : null;
  const botaoDoInicio = inicio && (
    <BotaoDoInicio
      mostra={inicio}
      tatica={tatica}
      editavel={editavel}
      semVideo={semVideo}
      origem={origem}
    />
  );

  function dicaDaEtapa() {
    const texto = desenho.passos[passo - 1]?.texto;
    if (texto !== undefined) {
      return { titulo, texto, acao };
    }
    if (guia) return guia.inicio;
    const { quandoUsar } = variante;
    if (quandoUsar) return { titulo: "Quando usar", texto: quandoUsar };
    return { titulo, texto: TEXTO_DO_INICIO };
  }

  function apoioSemPassos() {
    const videos = tatica.videos?.length ?? 0;
    if (videos === 1) return "O vídeo mostra como ela funciona.";
    if (videos > 1) return "Os vídeos mostram como ela funciona.";
    return editavel ? "Abra na quadra para montar a movimentação." : undefined;
  }

  function andar() {
    if (noFim) {
      if (!acabouDeChegar()) aoTreinar(peloTeclado);
      return;
    }
    avancar();
    // Este mesmo botão vira "Agora treine": o segundo toque de um toque duplo sairia daqui.
    if (passo + 1 === total) marcarMudanca();
  }

  /** Leva as peças ao fim do passo que está na tela, para a quadra e o texto combinarem. */
  const parar = () => deslizarAte(passo);

  function voltar() {
    deslizarAte(passo - 1);
    // No início este botão se apaga ou vira outro, e o foco cairia na página.
    if (passo === 1) principal.current?.focus();
  }

  return (
    <View style={estilos.tela} {...ouvir}>
      <Quadra
        medida={medida}
        coberto={folga}
        desenho={desenho}
        passo={passo}
        tempo={tempo}
        voce={posicao}
        rotulo={`${tatica.nome}, ${titulo.toLowerCase()}. ${dica.texto}`}
      />
      <Painel
        testID="painel-branco"
        {...(!guia && opcoes.painel.arrastos.superficie)}
        style={[PUXAVEL, { marginTop: -folga }]}
      >
        {total > 0 && <BarrasDePasso total={total} feitos={passo} aoIrPara={deslizarAte} />}
        <View style={estilos.linha}>
          {total > 0 ? (
            <DicaDaEtapa altura={LUGAR_DO_TEXTO + folga} {...dica} />
          ) : (
            <SemPassos
              titulo={`Esta ${tatica.variantes.length === 1 ? "tática" : "variante"} ainda não tem passos`}
              texto={apoioSemPassos()}
            />
          )}
          {!guia && (
            <Opcoes
              {...opcoes}
              aoEscolherVariante={(id) => {
                irPara(0);
                opcoes.aoEscolherVariante(id);
              }}
              aoSair={parar}
            />
          )}
        </View>
        {total > 0 ? (
          <View
            testID="botoes-de-aprender"
            style={estilos.botoes}
            onLayout={({ nativeEvent }) => setLarguraDaLinha(nativeEvent.layout.width)}
          >
            {botaoDoInicio ?? (
              <BotaoDeIcone
                icone="volta"
                rotulo="Voltar um passo"
                espessura={2.4}
                desativado={passo === 0}
                aoTocar={() => !ehEco() && voltar()}
              />
            )}
            <BotaoDeVerTudo
              tocando={tocando}
              comIcone={larguraDaLinha >= CABE.semSeta}
              estreito={botaoDoInicio !== null}
              aoVer={() => !ehEco() && reproduzirTudo()}
              aoParar={parar}
            />
            <Botao
              ref={principal}
              comSeta={!noFim && larguraDaLinha >= CABE.comSeta}
              aoTocar={() => !ehEco() && andar()}
              comFoco={comFoco}
              style={[estilos.principal, guia && (passo === 0 || noFim) && DESTAQUE]}
            >
              {noFim ? "Agora treine" : passo === 0 ? "Primeiro passo" : "Próximo passo"}
            </Botao>
          </View>
        ) : (
          (editavel || inicio === "video" || inicio === "dicas") && (
            <View style={estilos.botoes}>
              {/* "+ Vídeo" não entra aqui: antes dele vem montar a tática. */}
              {inicio !== "por" && botaoDoInicio}
              {editavel && (
                <Botao
                  aoTocar={() => router.push(enderecarTatica(tatica.id, origem, "/editar"))}
                  style={estilos.editar}
                >
                  Editar na quadra
                </Botao>
              )}
            </View>
          )
        )}
      </Painel>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flexGrow: 1 },
  // Não segura o toque: ele é das barras de passo, cujo alvo desce até aqui.
  linha: { flexDirection: "row", pointerEvents: "box-none" },
  // Os respiros são curtos para "Próximo passo" caber inteiro em 360 px de largura.
  botoes: { flexDirection: "row", gap: 8 },
  principal: { flex: 1, paddingHorizontal: 4, gap: 1 },
  editar: { flex: 1 },
});
