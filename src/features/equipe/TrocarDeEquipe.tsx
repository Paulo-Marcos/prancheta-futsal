import { Pressable, StyleSheet, View } from "react-native";
import { LinhaDaGaveta } from "@/compartilhado/controles/Gaveta";
import { Icone } from "@/compartilhado/controles/Icone";
import { PainelLateral } from "@/compartilhado/controles/PainelLateral";
import { Texto } from "@/compartilhado/controles/Texto";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { usePainelLateral } from "@/compartilhado/controles/usePainelLateral";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import { NOME_DO_PAPEL, type Equipe } from "@/dominio/equipe/equipe";

type Props = {
  equipes: readonly Equipe[];
  aberta: Equipe;
  aoEscolher: (id: string) => void;
  aoCriar: () => void;
  /** Presente para quem pode mudar o nome da que está aberta. */
  aoRenomear?: () => void;
  /** Presente para quem pode excluir a que está aberta. */
  aoExcluir?: () => void;
};

/** O nome da equipe no topo e o painel que troca de uma para outra. */
export function TrocarDeEquipe(props: Props) {
  const { equipes, aberta, aoEscolher, aoCriar, aoRenomear, aoExcluir } = props;
  const painel = usePainelLateral();
  const ids = equipes.map(({ id }) => id);
  const opcao = useOpcoesPorTeclado({ valores: ids, escolhido: aberta.id, aoEscolher });

  function sairPara(folha: () => void) {
    painel.sumir();
    folha();
  }

  return (
    <>
      <Pressable
        role="button"
        aria-label={`Equipe ${aberta.nome}. Trocar`}
        aria-expanded={painel.aberto}
        onPress={painel.abrir}
        style={estilos.botao}
      >
        <Texto peso={700} cor={cores.azul} numberOfLines={1} style={estilos.nome}>
          {aberta.nome}
        </Texto>
        <View style={estilos.seta}>
          <Icone nome="abre" cor={cores.azul} tamanho={18} />
        </View>
      </Pressable>
      <PainelLateral titulo="Suas equipes" painel={painel}>
        <View role="radiogroup" aria-label="Equipe" style={estilos.equipes}>
          {equipes.map(({ id, nome, meuPapel, membros }, i) => {
            const marcada = id === aberta.id;
            const papel = `Você é ${NOME_DO_PAPEL[meuPapel].toLowerCase()}`;
            const gente = `${membros.length} ${membros.length === 1 ? "pessoa" : "pessoas"}`;
            return (
              <Pressable
                key={id}
                {...opcao(i)}
                role="radio"
                aria-checked={marcada}
                aria-label={`${nome}. ${papel}, ${gente}`}
                style={[estilos.equipe, marcada && estilos.marcada]}
              >
                <Texto tamanho={16} peso={700} numberOfLines={1}>
                  {nome}
                </Texto>
                <Texto tamanho={14} cor={cores.suave}>
                  {`${papel}, ${gente}`}
                </Texto>
              </Pressable>
            );
          })}
        </View>
        <View style={estilos.acoes}>
          {aoRenomear && (
            <LinhaDaGaveta icone="lapis" nome="Mudar o nome" aoTocar={() => sairPara(aoRenomear)} />
          )}
          <LinhaDaGaveta icone="mais" nome="Criar outra equipe" aoTocar={() => sairPara(aoCriar)} />
          {aoExcluir && (
            <Pressable
              role="button"
              onPress={() => sairPara(aoExcluir)}
              style={({ pressed }) => [estilos.excluir, pressed && estilos.pressionada]}
            >
              <Texto tamanho={16} peso={700} cor={cores.erro} numberOfLines={2}>
                {`Excluir ${aberta.nome}`}
              </Texto>
            </Pressable>
          )}
        </View>
      </PainelLateral>
    </>
  );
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
  equipes: { gap: 8 },
  equipe: {
    minHeight: 60,
    paddingVertical: 7,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: cores.linha,
    backgroundColor: cores.cartao,
  },
  marcada: { borderWidth: 2, borderColor: cores.azul, backgroundColor: cores.azulClaro },
  excluir: { minHeight: 48, justifyContent: "center" },
  pressionada: { opacity: 0.6 },
  acoes: { marginTop: "auto", paddingTop: 6, borderTopWidth: 1, borderTopColor: cores.linha },
});
