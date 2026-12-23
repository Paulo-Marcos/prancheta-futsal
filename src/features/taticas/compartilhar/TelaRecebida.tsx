import { useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Botao } from "@/compartilhado/controles/Botao";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Painel } from "@/compartilhado/controles/Painel";
import { PUXAVEL } from "@/compartilhado/controles/PainelLateral";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo } from "@/compartilhado/controles/Topo";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { CartaoDeLugar } from "@/compartilhado/lugar/pecas";
import { usePeloTeclado } from "@/compartilhado/controles/usePeloTeclado";
import { useMedidaDaQuadra } from "@/compartilhado/quadra/MolduraDaQuadra";
import { Quadra } from "@/compartilhado/quadra/Quadra";
import { cores } from "@/compartilhado/tema/tema";
import { tentarGuardar } from "@/compartilhado/tentarGuardar";
import { parteDe } from "@/dominio/jogada/jogada";
import type { Equipe } from "@/dominio/equipe/equipe";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TEXTO_DO_INICIO } from "../Aprender";
import { Opcoes } from "../Opcoes";
import { TelaDaTatica } from "../TelaDaTatica";
import { LUGAR_DO_TEXTO, TextoDoPasso } from "../TextoDoPasso";
import { usePainelDeOpcoes } from "../usePainelDeOpcoes";
import { usePosicaoEscolhida } from "../usePosicaoEscolhida";

type Props = {
  tatica: Tatica;
  /** Numa equipe ou, com nulo, só no celular. Diz se guardou. Quem guarda também abre a guardada. */
  aoGuardar: (equipeId: string | null) => Promise<boolean>;
  /** As equipes em que a pessoa pode pôr táticas. Sem nenhuma, vai para o celular sem perguntar. */
  ondeGuardar?: readonly Equipe[];
  /** Presente quando a pessoa já tem outra versão desta tática. */
  aoAbrirAMinha?: () => void;
};

/** Mostra a tática de um link antes de ela ser da pessoa. Nada é guardado sem ela pedir. */
export function TelaRecebida({ tatica, aoGuardar, ondeGuardar = [], aoAbrirAMinha }: Props) {
  const margens = useSafeAreaInsets();
  const [soVer, setSoVer] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const guardando = useRef(false);
  const [varianteId, setVarianteId] = useState(tatica.variantes[0].id);
  const [posicao, escolherPosicao] = usePosicaoEscolhida();
  const { peloTeclado, ouvir } = usePeloTeclado();
  const inicio = useSharedValue(0);
  const medida = useMedidaDaQuadra(parteDe(tatica.variantes[0].desenho));
  const painel = usePainelDeOpcoes();
  const variante = tatica.variantes.find(({ id }) => id === varianteId) ?? tatica.variantes[0];

  function guardar() {
    if (ondeGuardar.length > 0) setPerguntando(true);
    else void guardarEm(null);
  }

  async function guardarEm(equipeId: string | null) {
    // Dois toques seguidos guardariam duas. Depois de guardar, quem recebe os toques é a outra tela.
    if (guardando.current) return;
    guardando.current = true;
    const recusa = await tentarGuardar(() => aoGuardar(equipeId));
    if (recusa === null) return;
    guardando.current = false;
    setPerguntando(false);
    setFalha(recusa);
    // A recusa aparece junto dos botões de tentar de novo.
    setSoVer(false);
  }

  const ondePor = perguntando && (
    <GuardarOnde
      equipes={ondeGuardar}
      temVideo={Boolean(tatica.videos?.length)}
      aoEscolher={(equipeId) => void guardarEm(equipeId)}
      aoFechar={() => setPerguntando(false)}
    />
  );
  if (soVer) {
    return (
      <>
        <TelaDaTatica
          tatica={tatica}
          varianteInicial={varianteId}
          comFoco={peloTeclado}
          guardar={{ aoTocar: guardar, comoCopia: aoAbrirAMinha !== undefined }}
        />
        {ondePor}
      </>
    );
  }

  const situacao = variante.quandoUsar
    ? { titulo: "Quando usar", texto: variante.quandoUsar }
    : { titulo: "Posição inicial", texto: TEXTO_DO_INICIO };

  return (
    <View style={estilos.tela} {...ouvir}>
      <Coluna style={{ backgroundColor: cores.cartao, paddingBottom: margens.bottom }}>
        <Topo titulo={tatica.nome} apoio="Recebida por link" />
        <ScrollView contentContainerStyle={estilos.conteudo} bounces={false}>
          <Quadra
            medida={medida}
            desenho={variante.desenho}
            passo={0}
            tempo={inicio}
            voce={posicao}
            rotulo={`${tatica.nome}, posição inicial. ${situacao.texto}`}
          />
          {aoAbrirAMinha ? (
            <Painel>
              <View>
                <Texto role="heading" aria-level={2} tamanho={20} peso={800} style={estilos.titulo}>
                  Você já tem esta tática
                </Texto>
                <Recado falha={falha}>
                  A do link é diferente da sua. A sua não muda sem você pedir.
                </Recado>
              </View>
              <Botao aoTocar={guardar}>Guardar como cópia</Botao>
              <Botao tipo="secundario" aoTocar={aoAbrirAMinha}>
                Abrir a minha
              </Botao>
              <Botao tipo="texto" aoTocar={() => setSoVer(true)}>
                Ver a recebida
              </Botao>
            </Painel>
          ) : (
            <Painel {...painel.arrastos.superficie} style={PUXAVEL}>
              <View style={estilos.linha}>
                <View aria-live="polite" style={estilos.dica}>
                  <Texto tamanho={14} peso={700} cor={cores.suave}>
                    {situacao.titulo}
                  </Texto>
                  <TextoDoPasso>{situacao.texto}</TextoDoPasso>
                </View>
                <Opcoes
                  painel={painel}
                  tatica={tatica}
                  variante={variante}
                  aoEscolherVariante={setVarianteId}
                  posicao={posicao}
                  aoEscolherPosicao={escolherPosicao}
                  editavel={false}
                  guardar={{ aoTocar: guardar, comoCopia: false }}
                />
              </View>
              <Recado falha={falha}>Guardada, ela entra na sua lista e abre sem internet.</Recado>
              <View style={estilos.botoes}>
                <Botao tipo="secundario" aoTocar={() => setSoVer(true)} style={estilos.botao}>
                  Só ver
                </Botao>
                <Botao aoTocar={guardar} style={estilos.botao}>
                  Guardar
                </Botao>
              </View>
            </Painel>
          )}
        </ScrollView>
      </Coluna>
      {ondePor}
    </View>
  );
}

type OndeProps = {
  equipes: readonly Equipe[];
  /** A equipe ainda não guarda vídeo: quem escolhe precisa saber antes. */
  temVideo: boolean;
  aoEscolher: (equipeId: string | null) => void;
  aoFechar: () => void;
};

/** Para quem pode pôr táticas numa equipe: quem vai ver a que chegou. */
function GuardarOnde({ equipes, temVideo, aoEscolher, aoFechar }: OndeProps) {
  // Os cartões nascem onde estava o "Guardar".
  const { ehEco } = useEcoDoToque(true);
  const escolher = (equipeId: string | null) => () => {
    if (!ehEco()) aoEscolher(equipeId);
  };
  return (
    <Gaveta titulo="Guardar onde?" comFechar aoFechar={aoFechar}>
      <View style={estilos.lugares}>
        {equipes.map(({ id, nome }) => (
          <CartaoDeLugar
            key={id}
            nome={nome}
            apoio={temVideo ? "A equipe toda vê, mas sem os vídeos" : "A equipe toda vê"}
            aoTocar={escolher(id)}
          />
        ))}
        <CartaoDeLugar nome="Só neste celular" apoio="Ninguém mais vê" aoTocar={escolher(null)} />
      </View>
    </Gaveta>
  );
}

/** O que muda ao guardar ou, depois de uma recusa, por que não guardou. */
function Recado({ falha, children }: { falha: string | null; children: string }) {
  if (falha === null) return <Texto cor={cores.suave}>{children}</Texto>;
  return (
    <Texto role="alert" peso={600} cor={cores.erro}>
      {falha}
    </Texto>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flexGrow: 1 },
  titulo: { letterSpacing: -0.2 },
  linha: { flexDirection: "row", alignItems: "center" },
  dica: { flex: 1, maxHeight: LUGAR_DO_TEXTO },
  botoes: { flexDirection: "row", gap: 10 },
  botao: { flex: 1 },
  lugares: { gap: 10 },
});
