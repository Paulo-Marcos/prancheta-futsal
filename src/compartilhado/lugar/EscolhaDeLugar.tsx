import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { LinhaDaGaveta } from "@/compartilhado/controles/Gaveta";
import { Icone } from "@/compartilhado/controles/Icone";
import { PainelLateral } from "@/compartilhado/controles/PainelLateral";
import { Texto } from "@/compartilhado/controles/Texto";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { usePainelLateral } from "@/compartilhado/controles/usePainelLateral";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import { NOME_DO_PAPEL, type Equipe } from "@/dominio/equipe/equipe";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { mudarDeLugar } from "@/infraestrutura/equipe/lugar";
import { CartaoDeLugar } from "./CartaoDeLugar";

export const SO_NESTE_CELULAR = "Só neste celular";
const NO_CELULAR = "no celular";

type Props = {
  lugar: Lugar;
  /** O que a tela lista, no singular e no plural. */
  oQue: [um: string, varios: string];
  /** Já se está no lugar novo: a tela lê de lá. */
  aoMudar: () => unknown;
};

/** Onde a pessoa está, no alto da lista, e o painel que troca de lugar. */
export function EscolhaDeLugar({ lugar, oQue, aoMudar }: Props) {
  const { equipes, equipe, noCelular } = lugar;
  const painel = usePainelLateral();
  const nome = equipe?.nome ?? SO_NESTE_CELULAR;
  const lugares = [...equipes.map(({ id }) => id), NO_CELULAR];
  const aberto = equipe?.id ?? NO_CELULAR;
  const opcao = useOpcoesPorTeclado({
    valores: lugares,
    escolhido: aberto,
    aoEscolher: (id) => void mudarDeLugar(id === NO_CELULAR ? null : id).then(aoMudar),
  });

  return (
    <>
      <Pressable
        role="button"
        aria-label={equipe ? `Equipe ${nome}. Trocar` : `${nome}. Trocar`}
        aria-expanded={painel.aberto}
        onPress={painel.abrir}
        style={estilos.botao}
      >
        <Texto peso={700} cor={cores.azul} numberOfLines={1} style={estilos.nome}>
          {nome}
        </Texto>
        <View style={estilos.seta}>
          <Icone nome="abre" cor={cores.azul} tamanho={18} />
        </View>
      </Pressable>
      <PainelLateral titulo="Mostrar" painel={painel}>
        <View role="radiogroup" aria-label="Mostrar" style={estilos.lugares}>
          {equipes.map((esta, i) => (
            <CartaoDeLugar
              key={esta.id}
              nome={esta.nome}
              apoio={descreverEquipe(esta)}
              opcao={{ marcada: esta.id === aberto, ...opcao(i) }}
            />
          ))}
          <CartaoDeLugar
            nome={SO_NESTE_CELULAR}
            apoio={
              noCelular === 0
                ? "Ninguém mais vê"
                : `${noCelular} ${oQue[noCelular === 1 ? 0 : 1]}, ninguém mais vê`
            }
            opcao={{ marcada: aberto === NO_CELULAR, ...opcao(equipes.length) }}
          />
        </View>
        <View style={estilos.pe}>
          <LinhaDaGaveta
            icone="mais"
            nome="Criar outra equipe"
            aoTocar={() => {
              painel.sumir();
              router.push({ pathname: "/equipe", params: { criar: "1" } });
            }}
          />
        </View>
      </PainelLateral>
    </>
  );
}

function descreverEquipe({ meuPapel, membros }: Equipe): string {
  const gente = `${membros.length} ${membros.length === 1 ? "pessoa" : "pessoas"}`;
  return `Você é ${NOME_DO_PAPEL[meuPapel].toLowerCase()}, ${gente}`;
}

const estilos = StyleSheet.create({
  botao: {
    flexShrink: 1,
    maxWidth: 176,
    minHeight: alturas.toque,
    paddingLeft: 14,
    paddingRight: 10,
    borderRadius: raios.chip,
    backgroundColor: cores.azulClaro,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  nome: { flexShrink: 1 },
  // Com um nome comprido, quem encolhe é o nome.
  seta: { flexShrink: 0 },
  lugares: { gap: 8 },
  pe: { marginTop: "auto", paddingTop: 6, borderTopWidth: 1, borderTopColor: cores.linha },
});
