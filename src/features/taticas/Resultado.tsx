import { useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { NaoGuardou } from "@/compartilhado/controles/NaoGuardou";
import { Texto } from "@/compartilhado/controles/Texto";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { alturas, cores } from "@/compartilhado/tema/tema";
import { conselhoDoResultado } from "./fraseDaResposta";

type Props = { respostas: readonly boolean[] };
type TituloProps = Props & {
  /** Por que a marca não ficou, no lugar do conselho: o painel não cresce. */
  falha: string | null;
};

export function TituloDoResultado({ respostas, falha }: TituloProps) {
  const acertos = respostas.filter(Boolean).length;
  return (
    <View style={estilos.fala}>
      <Texto role="heading" aria-level={2} tamanho={22} peso={800} style={estilos.titulo}>
        {`Você acertou ${acertos} de ${respostas.length}`}
      </Texto>
      <NaoGuardou falha={falha} />
      {falha === null && (
        <Texto tamanho={14} cor={cores.suave} style={estilos.conselho}>
          {conselhoDoResultado(respostas)}
        </Texto>
      )}
    </View>
  );
}

/** Acima disto, "Passo 6" não cabe no cartão em celular estreito: fica só o número. */
const CABEM_COM_NOME = 5;

type PassosProps = Props & {
  aoRever: (passo: number) => void;
  /** O primeiro cartão nasce em foco, para quem vem pelo teclado. */
  comFoco: boolean;
};

/**
 * Um cartão por passo; tocar leva a ele em Aprender. Quando são muitos, a fila corre de lado: o
 * painel não cresce, e a quadra não pula. */
export function PassosRespondidos({ respostas, aoRever, comFoco }: PassosProps) {
  const primeiro = useRef<ComponentRef<typeof View>>(null);
  useFocoAoAbrir(primeiro, comFoco);
  return (
    <ScrollView
      role="list"
      testID="passos-respondidos"
      horizontal
      showsHorizontalScrollIndicator={false}
      style={estilos.rolagem}
      contentContainerStyle={estilos.passos}
    >
      {respostas.map((acertou, i) => {
        const passo = i + 1;
        const cor = acertou ? cores.ok : cores.erro;
        return (
          <View role="listitem" key={passo} style={estilos.item}>
            <Pressable
              ref={i === 0 ? primeiro : undefined}
              role="button"
              aria-label={`Passo ${passo}: ${acertou ? "certo" : "longe"}. Rever`}
              onPress={() => aoRever(passo)}
              style={[estilos.passo, !acertou && estilos.longe]}
            >
              <Icone nome={acertou ? "certo" : "errado"} tamanho={16} cor={cor} espessura={3.4} />
              <Texto tamanho={14} peso={700} cor={cor} numberOfLines={1} style={estilos.nome}>
                {respostas.length > CABEM_COM_NOME ? passo : `Passo ${passo}`}
              </Texto>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

/** Dá lugar ao anel de foco, que a rolagem cortaria. */
const FOLGA = 6;

const estilos = StyleSheet.create({
  titulo: { lineHeight: 24, letterSpacing: -0.3 },
  conselho: { lineHeight: 17 },
  fala: { flex: 1, justifyContent: "center" },
  rolagem: {
    flexGrow: 0,
    marginVertical: -FOLGA,
    marginHorizontal: -20,
  },
  passos: { flexGrow: 1, gap: 8, paddingVertical: FOLGA, paddingHorizontal: 20 },
  item: { flexGrow: 1, flexBasis: 0, minWidth: alturas.toque },
  passo: {
    height: alturas.toque,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: cores.okFundo,
  },
  nome: { lineHeight: 17 },
  longe: { backgroundColor: cores.erroFundo },
});
