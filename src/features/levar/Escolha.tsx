import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alternarComEspaco } from "@/compartilhado/controles/alternarComEspaco";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Botao } from "@/compartilhado/controles/Botao";
import { Caixa } from "@/compartilhado/controles/Caixa";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo } from "@/compartilhado/controles/Topo";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { CartaoDeLugar } from "@/compartilhado/lugar/CartaoDeLugar";
import { cores } from "@/compartilhado/tema/tema";
import type { Equipe } from "@/dominio/equipe/equipe";
import {
  planejarEnvios,
  type Envio,
  type Levavel,
  type Marcados,
  type Onde,
} from "@/dominio/equipe/levar";
import { levar, type Faltou } from "@/infraestrutura/equipe/levar";
import { mudarDeLugar } from "@/infraestrutura/equipe/lugar";
import {
  adiantaTentar,
  contarEnvios,
  contarOQueFaltou,
  descreverLevavel,
  pedirOResto,
} from "./frases";

type Props = {
  equipe: Equipe;
  equipes: readonly Equipe[];
  /** Quem abriu a tela: nada vai em nome de outra pessoa que entre depois. */
  pessoaId: string;
  onde: Onde;
  itens: readonly Levavel[];
  soEsta?: string;
  aoTrocarDeEquipe: (id: string) => void;
};

type Plano = { eram: readonly Envio[]; faltaram: readonly Envio[] };
type Situacao =
  | { em: "escolhendo" }
  | { em: "levando"; feitos: number; total: number }
  | { em: "levou"; eram: readonly Envio[]; faltaram: readonly Faltou[] };

/** Os que se marcam num só lugar da tela vão em dois grupos. */
const separar = (itens: readonly Pick<Levavel, "tipo" | "id">[]): Marcados => {
  const doTipo = (tipo: Levavel["tipo"]) =>
    new Set(itens.filter((item) => item.tipo === tipo).map(({ id }) => id));
  return { taticas: doTipo("tatica"), treinos: doTipo("treino") };
};
const separarEnvios = (envios: readonly Envio[]) =>
  separar(envios.map(({ tipo, de }) => ({ tipo, id: de })));

/** Marca o que vai, leva, e diz o que foi e o que faltou. */
export function Escolha(props: Props) {
  const { equipe, equipes, pessoaId, onde, itens, soEsta, aoTrocarDeEquipe } = props;
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        itens
          .filter((item) => (soEsta === undefined ? jaVemMarcado(item) : item.id === soEsta))
          .map(({ id }) => id),
      ),
  );
  const [situacao, setSituacao] = useState<Situacao>({ em: "escolhendo" });
  const [trocando, setTrocando] = useState(false);
  const ocupado = useRef(false);
  const { marcarMudanca, ehEco } = useEcoDoToque();
  const margens = useSafeAreaInsets();
  const escolhidos = separar(itens.filter(({ id }) => marcados.has(id)));
  const vao = planejarEnvios(onde, escolhidos, () => "");

  function alternar(id: string) {
    const novos = new Set(marcados);
    if (!novos.delete(id)) novos.add(id);
    setMarcados(novos);
  }

  /** `antes` é como ficou a última vez: o aviso do fim fala de tudo o que era para ir. */
  async function mandar(oQue: Marcados, antes: Plano = { eram: vao, faltaram: vao }) {
    if (ocupado.current || ehEco()) return;
    ocupado.current = true;
    const fim = await levar({ equipeId: equipe.id, pessoaId }, oQue, (feitos, total) =>
      setSituacao({ em: "levando", feitos, total }),
    );
    ocupado.current = false;
    marcarMudanca();
    // Sem ver o que a equipe tem agora, nada foi.
    const faltaram =
      "falha" in fim ? antes.faltaram.map((e) => ({ ...e, porQue: fim.falha })) : fim.faltaram;
    setSituacao({ em: "levou", eram: antes.eram, faltaram });
  }

  if (situacao.em === "levou") {
    const { eram, faltaram } = situacao;
    const comprida = faltaram.find(({ porQue }) => porQue === "nome_comprido");
    const encurtar = (id: string) =>
      void mudarDeLugar(null).then(() => router.push(`/tatica/${id}/detalhes`));
    const soTreinos = eram.every(({ tipo }) => tipo === "treino");
    const irPara = (destino: "/" | "/treinos") =>
      void mudarDeLugar(equipe.id).then(() => router.dismissTo(destino));
    return (
      <Moldura titulo={`Levar para ${equipe.nome}`}>
        <ScrollView contentContainerStyle={estilos.fim}>
          {faltaram.length === 0 ? (
            <Aviso
              icone="certo"
              titulo="Pronto, a equipe já vê"
              texto={`${contarEnvios(eram)} ${eram.length === 1 ? "está" : "estão"} em ${equipe.nome}. O que é seu continua em Só neste celular.`}
            >
              <Botao aoTocar={() => !ehEco() && irPara(soTreinos ? "/treinos" : "/")}>
                {soTreinos ? "Ver treinos da equipe" : "Ver táticas da equipe"}
              </Botao>
            </Aviso>
          ) : (
            <Aviso
              icone={
                faltaram.every(({ porQue }) => porQue === "sem_internet") ? "semSinal" : "alerta"
              }
              titulo={`${faltaram.length === 1 ? "Faltou" : "Faltaram"} ${faltaram.length} de ${eram.length}`}
              texto={contarOQueFaltou(eram, faltaram)}
            >
              <View style={estilos.botoes}>
                {comprida && (
                  <Botao aoTocar={() => !ehEco() && encurtar(comprida.de)}>Encurtar o nome</Botao>
                )}
                {/* Só o nome comprido faltando, tentar de novo daria no mesmo. */}
                {adiantaTentar(faltaram) && (
                  <Botao
                    tipo={comprida ? "secundario" : "principal"}
                    aoTocar={() => void mandar(separarEnvios(faltaram), situacao)}
                  >
                    {pedirOResto(faltaram)}
                  </Botao>
                )}
                <Botao
                  tipo={comprida ? "texto" : "secundario"}
                  aoTocar={() => !ehEco() && irPara("/")}
                >
                  Deixar para depois
                </Botao>
              </View>
            </Aviso>
          )}
        </ScrollView>
      </Moldura>
    );
  }

  const levando = situacao.em === "levando";
  return (
    <Moldura
      titulo={`Levar para ${equipe.nome}`}
      trocar={
        equipes.length > 1 && !levando
          ? {
              rotulo: `Levar para ${equipe.nome}. Trocar de equipe`,
              aoTocar: () => setTrocando(true),
            }
          : undefined
      }
    >
      <ScrollView contentContainerStyle={estilos.rolagem} testID="o-que-levar">
        <Texto tamanho={16} style={estilos.explicacao}>
          O que você marcar passa a ser da equipe. Todo mundo vê, e técnico e editores podem mudar.
          {vao.some(({ ficamVideos }) => ficamVideos) &&
            " Os vídeos ainda não vão: eles ficam só neste celular."}
        </Texto>
        <View style={estilos.itens}>
          {itens.map((item, i) => {
            const marcado = marcados.has(item.id);
            const alternarEste = () => !levando && alternar(item.id);
            return (
              <Pressable
                key={item.id}
                role="checkbox"
                aria-checked={marcado}
                onPress={alternarEste}
                onKeyDown={alternarComEspaco(alternarEste)}
                style={[estilos.item, i > 0 && estilos.divisa]}
              >
                <Caixa marcada={marcado} />
                <View style={estilos.textos}>
                  <Texto tamanho={16} peso={700}>
                    {item.nome}
                  </Texto>
                  <Texto tamanho={14} cor={cores.suave}>
                    {descreverLevavel(item)}
                  </Texto>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={[estilos.pe, { paddingBottom: 16 + margens.bottom }]}>
        {vao.length === 0 ? (
          <Alerta titulo="Nada marcado" texto="Marque o que a equipe deve ver." />
        ) : (
          <Botao aoTocar={() => void mandar(escolhidos)}>
            {levando
              ? `Levando ${Math.min(situacao.feitos + 1, situacao.total)} de ${situacao.total}…`
              : `Levar ${contarEnvios(vao)}`}
          </Botao>
        )}
        <Botao
          tipo="secundario"
          aoTocar={() => (router.canDismiss() ? router.back() : router.replace("/"))}
        >
          Agora não
        </Botao>
      </View>
      {trocando && (
        <Gaveta titulo="Levar para qual equipe?" comFechar aoFechar={() => setTrocando(false)}>
          <View style={estilos.botoes}>
            {equipes.map(({ id, nome }) => (
              <CartaoDeLugar
                key={id}
                nome={nome}
                apoio="A equipe toda vê"
                aoTocar={() => {
                  setTrocando(false);
                  aoTrocarDeEquipe(id);
                }}
              />
            ))}
          </View>
        </Gaveta>
      )}
    </Moldura>
  );
}

/** O que a equipe já viu de algum jeito e o treino que já passou só vão se a pessoa marcar. */
const jaVemMarcado = (item: Levavel): boolean =>
  item.aviso === null && !(item.tipo === "treino" && item.passou);

type MolduraProps = {
  titulo: string;
  trocar?: { rotulo: string; aoTocar: () => void };
  children: React.ReactNode;
};

function Moldura({ titulo, trocar, children }: MolduraProps) {
  return (
    <View style={estilos.tela}>
      <Coluna>
        <Topo titulo={titulo} trocar={trocar} apoio={trocar && "Trocar de equipe"} />
        {children}
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  fim: { padding: 20 },
  botoes: { gap: 10 },
  rolagem: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, gap: 16 },
  explicacao: { lineHeight: 23.2 },
  itens: { borderRadius: 16, backgroundColor: cores.cartao, overflow: "hidden" },
  item: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  divisa: { borderTopWidth: 1, borderTopColor: cores.linha },
  textos: { flex: 1 },
  pe: { paddingHorizontal: 20, paddingTop: 10, gap: 10 },
});
