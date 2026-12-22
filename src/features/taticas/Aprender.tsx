import { useRef, type ComponentRef } from "react";
import { StyleSheet, View } from "react-native";
import { BarrasDePasso } from "@/compartilhado/controles/BarrasDePasso";
import { Botao, BotaoDeIcone } from "@/compartilhado/controles/Botao";
import { Chips } from "@/compartilhado/controles/Chips";
import { SeletorDePosicao } from "@/compartilhado/controles/SeletorDePosicao";
import { Texto } from "@/compartilhado/controles/Texto";
import { encaixarQuadra, type Area } from "@/compartilhado/quadra/enquadramento";
import { Quadra } from "@/compartilhado/quadra/Quadra";
import { cores } from "@/compartilhado/tema/tema";
import type { Posicao, Variante } from "@/dominio/jogada/jogada";
import type { Tatica } from "@/dominio/tatica/tatica";
import { Painel, PAINEL_ESSENCIAL } from "@/compartilhado/controles/Painel";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { useReproducao } from "./useReproducao";

type Props = {
  tatica: Tatica;
  variante: Variante;
  aoEscolherVariante: (id: string) => void;
  posicao: Posicao | null;
  aoEscolherPosicao: (posicao: Posicao) => void;
  /** Zero é a posição inicial. Quem vem rever um passo do treino abre nele. */
  passoInicial: number;
  /** Quem veio pelo teclado segue de "Próximo passo". */
  comFoco: boolean;
  area: Area | null;
};

/** Abre pausada, na posição inicial: quem estuda decide quando a jogada anda. */
export function Aprender(props: Props) {
  const { tatica, variante, aoEscolherVariante, posicao, aoEscolherPosicao } = props;
  const { passoInicial, comFoco, area } = props;
  const principal = useRef<ComponentRef<typeof View>>(null);
  const { desenho } = variante;
  const total = desenho.passos.length;
  const { passo, tempo, irPara, avancar, reproduzirTudo } = useReproducao(total, passoInicial);
  const { ehEco } = useEcoDoToque(passoInicial > 0);
  const { alturaMaxima, encolheu } = encaixarQuadra(area, PAINEL_ESSENCIAL);

  const titulo = passo === 0 ? "Posição inicial" : `Passo ${passo} de ${total}`;
  const texto =
    desenho.passos[passo - 1]?.texto ??
    (total === 0
      ? "Esta variante ainda não tem passos."
      : "Veja onde cada um começa. Toque em Próximo passo para andar.");
  const noFim = passo === total;

  function andar() {
    if (noFim) irPara(0);
    else avancar();
  }

  function voltar() {
    irPara(passo - 1);
    // No início este botão se apaga, e o foco cairia na página.
    if (passo === 1) principal.current?.focus();
  }

  return (
    <>
      <Quadra
        desenho={desenho}
        passo={passo}
        tempo={tempo}
        voce={posicao}
        alturaMaxima={alturaMaxima}
        rotulo={`${tatica.nome}, ${titulo.toLowerCase()}. ${texto}`}
      />
      <Painel style={encolheu ? estilos.painelBaixo : estilos.painel}>
        <BarrasDePasso total={total} feitos={passo} aoIrPara={irPara} rentes={encolheu} />
        <View aria-live="polite" style={estilos.explicacao}>
          <Texto tamanho={14} peso={700} cor={cores.suave}>
            {titulo}
          </Texto>
          <Texto tamanho={17} peso={600}>
            {texto}
          </Texto>
        </View>
        {total > 0 && (
          <View style={estilos.botoes}>
            <BotaoDeIcone
              icone="volta"
              rotulo="Voltar um passo"
              espessura={2.4}
              desativado={passo === 0}
              aoTocar={() => !ehEco() && voltar()}
            />
            <Botao
              ref={principal}
              aoTocar={() => !ehEco() && andar()}
              comFoco={comFoco}
              style={estilos.principal}
            >
              {noFim ? "Ver de novo" : "Próximo passo"}
            </Botao>
            <BotaoDeIcone
              icone="reproduzir"
              rotulo="Reproduzir tudo"
              aoTocar={() => !ehEco() && reproduzirTudo()}
            />
          </View>
        )}
        <SeletorDePosicao escolhida={posicao} aoEscolher={aoEscolherPosicao} />
        {(tatica.variantes.length > 1 || variante.quandoUsar !== "") && (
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
            {variante.quandoUsar !== "" && <Texto cor={cores.suave}>{variante.quandoUsar}</Texto>}
          </View>
        )}
      </Painel>
    </>
  );
}

const estilos = StyleSheet.create({
  painel: { gap: 12 },
  painelBaixo: { gap: 14 },
  explicacao: { minHeight: 68 },
  botoes: { flexDirection: "row", gap: 10 },
  principal: { flex: 1 },
  variantes: { borderTopWidth: 1, borderTopColor: cores.linha, paddingTop: 14, gap: 10 },
  chips: { flexWrap: "wrap" },
});
