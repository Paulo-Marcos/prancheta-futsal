import { useRef, type ComponentRef } from "react";
import { StyleSheet, View } from "react-native";
import { BarrasDePasso } from "@/compartilhado/controles/BarrasDePasso";
import { Botao, BotaoDeIcone } from "@/compartilhado/controles/Botao";
import { SeletorDePosicao } from "@/compartilhado/controles/SeletorDePosicao";
import { Texto } from "@/compartilhado/controles/Texto";
import { encaixarQuadra, type Area } from "@/compartilhado/quadra/enquadramento";
import { Quadra } from "@/compartilhado/quadra/Quadra";
import { cores } from "@/compartilhado/tema/tema";
import type { Posicao, Variante } from "@/dominio/jogada/jogada";
import type { Tatica } from "@/dominio/tatica/tatica";
import { Painel, PAINEL_ESSENCIAL } from "@/compartilhado/controles/Painel";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { EscolhaDeVariante } from "./EscolhaDeVariante";
import { SemPassos } from "./SemPassos";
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
  /** A pessoa criou esta tática e pode mudá-la. */
  editavel: boolean;
  area: Area | null;
};

/** Abre pausada, na posição inicial: quem estuda decide quando a jogada anda. */
export function Aprender(props: Props) {
  const { tatica, variante, aoEscolherVariante, posicao, aoEscolherPosicao } = props;
  const { passoInicial, comFoco, editavel, area } = props;
  const principal = useRef<ComponentRef<typeof View>>(null);
  const { desenho } = variante;
  const total = desenho.passos.length;
  const { passo, tempo, irPara, deslizarAte, avancar, reproduzirTudo } = useReproducao(
    total,
    passoInicial,
  );
  const { ehEco } = useEcoDoToque(passoInicial > 0);
  const { alturaMaxima, encolheu } = encaixarQuadra(area, PAINEL_ESSENCIAL);

  const titulo = passo === 0 ? "Posição inicial" : `Passo ${passo} de ${total}`;
  const texto =
    desenho.passos[passo - 1]?.texto ??
    (total === 0
      ? "Ainda sem passos."
      : "Veja onde cada um começa. Toque em Próximo passo para andar.");
  const noFim = passo === total;

  function andar() {
    if (noFim) deslizarAte(0);
    else avancar();
  }

  function voltar() {
    deslizarAte(passo - 1);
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
      <Painel
        style={total === 0 ? estilos.semPassos : encolheu ? estilos.painelBaixo : estilos.painel}
      >
        {total === 0 ? (
          <SemPassos tatica={tatica} editavel={editavel} />
        ) : (
          <>
            <BarrasDePasso total={total} feitos={passo} aoIrPara={deslizarAte} rentes={encolheu} />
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
            <SeletorDePosicao escolhida={posicao} aoEscolher={aoEscolherPosicao} />
          </>
        )}
        <EscolhaDeVariante
          tatica={tatica}
          variante={variante}
          aoEscolher={(id) => {
            irPara(0);
            aoEscolherVariante(id);
          }}
        />
      </Painel>
    </>
  );
}

const estilos = StyleSheet.create({
  painel: { gap: 12 },
  painelBaixo: { gap: 14 },
  semPassos: { gap: 16 },
  explicacao: { minHeight: 68 },
  botoes: { flexDirection: "row", gap: 10 },
  principal: { flex: 1 },
});
