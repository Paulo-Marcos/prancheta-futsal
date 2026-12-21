import { StyleSheet, View } from "react-native";
import { BarrasDePasso } from "@/compartilhado/controles/BarrasDePasso";
import { Botao, BotaoDeIcone } from "@/compartilhado/controles/Botao";
import { Chips } from "@/compartilhado/controles/Chips";
import { SeletorDePosicao } from "@/compartilhado/controles/SeletorDePosicao";
import { Texto } from "@/compartilhado/controles/Texto";
import { Quadra } from "@/compartilhado/quadra/Quadra";
import { cores } from "@/compartilhado/tema/tema";
import type { Posicao, Variante } from "@/dominio/jogada/jogada";
import type { Tatica } from "@/dominio/tatica/tatica";
import { Painel } from "./Painel";
import { useReproducao } from "./useReproducao";

type Props = {
  tatica: Tatica;
  variante: Variante;
  aoEscolherVariante: (id: string) => void;
  posicao: Posicao | null;
  aoEscolherPosicao: (posicao: Posicao) => void;
};

/** Abre pausada, na posição inicial: quem estuda decide quando a jogada anda. */
export function Aprender(props: Props) {
  const { tatica, variante, aoEscolherVariante, posicao, aoEscolherPosicao } = props;
  const { desenho } = variante;
  const total = desenho.passos.length;
  const { passo, tempo, irPara, avancar, reproduzirTudo } = useReproducao(total);

  const titulo = passo === 0 ? "Posição inicial" : `Passo ${passo} de ${total}`;
  const texto =
    desenho.passos[passo - 1]?.texto ??
    "Veja onde cada um começa. Toque em Próximo passo para andar.";
  const noFim = passo === total;

  return (
    <>
      <Quadra
        desenho={desenho}
        passo={passo}
        tempo={tempo}
        voce={posicao}
        rotulo={`${tatica.nome}, ${titulo.toLowerCase()}. ${texto}`}
      />
      <Painel style={estilos.painel}>
        <BarrasDePasso total={total} feitos={passo} aoIrPara={irPara} />
        <View aria-live="polite" style={estilos.explicacao}>
          <Texto tamanho={14} peso={700} cor={cores.suave}>
            {titulo}
          </Texto>
          <Texto tamanho={17} peso={600}>
            {texto}
          </Texto>
        </View>
        <View style={estilos.botoes}>
          <BotaoDeIcone
            icone="volta"
            rotulo="Voltar um passo"
            espessura={2.4}
            desativado={passo === 0}
            aoTocar={() => irPara(passo - 1)}
          />
          <Botao aoTocar={noFim ? () => irPara(0) : avancar} style={estilos.principal}>
            {noFim ? "Ver de novo" : "Próximo passo"}
          </Botao>
          <BotaoDeIcone icone="reproduzir" rotulo="Reproduzir tudo" aoTocar={reproduzirTudo} />
        </View>
        <SeletorDePosicao escolhida={posicao} aoEscolher={aoEscolherPosicao} />
        <View style={estilos.variantes}>
          {tatica.variantes.length > 1 && (
            <Chips
              rotulo="Variante"
              opcoes={tatica.variantes.map(({ id, nome }) => ({ valor: id, nome }))}
              escolhida={variante.id}
              aoEscolher={(id) => {
                irPara(0);
                aoEscolherVariante(id);
              }}
              style={estilos.chips}
            />
          )}
          <Texto cor={cores.suave}>{variante.quandoUsar}</Texto>
        </View>
      </Painel>
    </>
  );
}

const estilos = StyleSheet.create({
  painel: { gap: 12 },
  explicacao: { minHeight: 68 },
  botoes: { flexDirection: "row", gap: 10 },
  principal: { flex: 1 },
  variantes: { borderTopWidth: 1, borderTopColor: cores.linha, paddingTop: 14, gap: 10 },
  chips: { flexWrap: "wrap" },
});
