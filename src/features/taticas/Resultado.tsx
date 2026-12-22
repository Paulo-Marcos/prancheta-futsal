import { useRef, type ComponentRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { alturas, cores } from "@/compartilhado/tema/tema";
import { conselhoDoResultado } from "./fraseDaResposta";

type Props = { respostas: readonly boolean[] };

export function TituloDoResultado({ respostas }: Props) {
  const acertos = respostas.filter(Boolean).length;
  return (
    <>
      <Texto role="heading" aria-level={2} tamanho={24} peso={800} style={estilos.titulo}>
        {`Você acertou ${acertos} de ${respostas.length}`}
      </Texto>
      <Texto tamanho={16} cor={cores.suave} style={estilos.conselho}>
        {conselhoDoResultado(respostas)}
      </Texto>
    </>
  );
}

/** Acima disto, "Passo 6" não cabe no cartão em celular estreito: fica só o número. */
const CABEM_COM_NOME = 5;

type PassosProps = Props & {
  aoRever: (passo: number) => void;
  /** O primeiro cartão nasce em foco, para quem vem pelo teclado. */
  comFoco: boolean;
};

/** Um cartão por passo; tocar leva a ele em Aprender. */
export function PassosRespondidos({ respostas, aoRever, comFoco }: PassosProps) {
  const primeiro = useRef<ComponentRef<typeof View>>(null);
  useFocoAoAbrir(primeiro, comFoco);
  return (
    <View role="list" style={estilos.passos}>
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
              <Icone nome={acertou ? "certo" : "errado"} tamanho={20} cor={cor} espessura={3} />
              <Texto tamanho={14} peso={700} cor={cor} numberOfLines={1}>
                {respostas.length > CABEM_COM_NOME ? passo : `Passo ${passo}`}
              </Texto>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  titulo: { letterSpacing: -0.3 },
  conselho: { marginTop: 4 },
  passos: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  item: { flexGrow: 1, flexBasis: 0, minWidth: alturas.toque },
  passo: {
    minHeight: 60,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: cores.okFundo,
  },
  longe: { backgroundColor: cores.erroFundo },
});
