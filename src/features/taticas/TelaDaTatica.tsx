import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo, type Volta } from "@/compartilhado/controles/Topo";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import type { Area } from "@/compartilhado/quadra/enquadramento";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";
import { Aprender } from "./Aprender";
import { OpcoesDaTatica } from "./OpcoesDaTatica";
import { Treinar } from "./Treinar";
import { usePosicaoEscolhida } from "./usePosicaoEscolhida";

type Modo = "aprender" | "treinar";

type Props = {
  tatica: Tatica;
  /** A pessoa criou esta tática e pode mudá-la. */
  editavel?: boolean;
  /** A que abre primeiro. Sem ela, ou se ela não existe mais, a principal. */
  varianteInicial?: string;
  /** Para onde a seta leva, quando não é a lista. */
  volta?: Volta;
};

/** A variante e a posição valem para os dois modos: treina-se o que se acabou de ver. */
export function TelaDaTatica({ tatica, editavel = false, varianteInicial, volta }: Props) {
  const margens = useSafeAreaInsets();
  const [modo, setModo] = useState<Modo>("aprender");
  const [revisao, setRevisao] = useState({ passo: 0, comFoco: false });
  const [varianteId, setVarianteId] = useState(varianteInicial);
  const [posicao, escolherPosicao] = usePosicaoEscolhida();
  const [comOpcoes, setComOpcoes] = useState(false);
  const [area, setArea] = useState<Area | null>(null);
  const variante = tatica.variantes.find(({ id }) => id === varianteId) ?? tatica.variantes[0];
  const semPassos = variante.desenho.passos.length === 0;
  const treinando = modo === "treinar" && posicao !== null;

  function abrir(novo: Modo, passo = 0, comFoco = false) {
    setRevisao({ passo, comFoco });
    setModo(novo);
  }

  const medir = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setArea({ largura: layout.width, altura: layout.height });

  return (
    <View style={estilos.tela}>
      <Coluna style={{ backgroundColor: cores.cartao, paddingBottom: margens.bottom }}>
        <Topo
          titulo={tatica.nome}
          volta={volta}
          apoio={treinando || semPassos ? variante.nome : undefined}
          acao={
            editavel && (
              <Pressable
                role="button"
                aria-label="Opções da tática"
                onPress={() => setComOpcoes(true)}
                style={estilos.opcoes}
              >
                <Icone nome="pontos" cor={cores.cartao} />
              </Pressable>
            )
          }
        >
          <Abas modo={modo} aoTrocar={(novo) => abrir(novo)} />
        </Topo>
        <ScrollView contentContainerStyle={estilos.conteudo} onLayout={medir} testID="conteudo">
          {semPassos && modo === "treinar" ? (
            <View style={estilos.semPassos}>
              <Aviso
                icone="quadra"
                titulo="Ainda não há o que treinar"
                texto="Esta variante só tem a posição inicial."
              />
            </View>
          ) : treinando ? (
            <Treinar
              variante={variante}
              posicao={posicao}
              aoEscolherPosicao={escolherPosicao}
              aoRever={(passo, peloTeclado) => abrir("aprender", passo, peloTeclado)}
              area={area}
            />
          ) : (
            <Aprender
              tatica={tatica}
              variante={variante}
              aoEscolherVariante={setVarianteId}
              posicao={posicao}
              aoEscolherPosicao={escolherPosicao}
              passoInicial={revisao.passo}
              comFoco={revisao.comFoco}
              editavel={editavel}
              area={area}
            />
          )}
        </ScrollView>
      </Coluna>
      {comOpcoes && <OpcoesDaTatica tatica={tatica} aoFechar={() => setComOpcoes(false)} />}
    </View>
  );
}

const MODOS: readonly Modo[] = ["aprender", "treinar"];
const NOME_DO_MODO: Record<Modo, string> = { aprender: "Aprender", treinar: "Treinar" };

function Abas({ modo, aoTrocar }: { modo: Modo; aoTrocar: (modo: Modo) => void }) {
  const opcao = useOpcoesPorTeclado({ valores: MODOS, escolhido: modo, aoEscolher: aoTrocar });
  return (
    <View role="tablist" style={estilos.modos}>
      {MODOS.map((este, i) => (
        <Pressable
          key={este}
          {...opcao(i)}
          role="tab"
          aria-selected={este === modo}
          style={[estilos.aba, este === modo && estilos.abaAtiva]}
        >
          <Texto peso={700} cor={este === modo ? cores.marinho : cores.cartao}>
            {NOME_DO_MODO[este]}
          </Texto>
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  opcoes: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: raios.botao,
    alignItems: "center",
    justifyContent: "center",
  },
  modos: { flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingBottom: 12 },
  aba: {
    flex: 1,
    minHeight: alturas.toque,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  abaAtiva: { backgroundColor: cores.cartao },
  conteudo: { flexGrow: 1 },
  semPassos: { flexGrow: 1, padding: 20, backgroundColor: cores.fundo },
});
