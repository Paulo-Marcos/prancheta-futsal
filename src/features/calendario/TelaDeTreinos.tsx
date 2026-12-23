import { Link } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Botao } from "@/compartilhado/controles/Botao";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import { acharDoDia, acharProximos, type Agora } from "@/dominio/treino/agenda";
import { mesDe, nomearDia, type Dia } from "@/dominio/treino/dia";
import type { TreinosGuardados } from "@/infraestrutura/aparelho/treinos";
import { AvisoDeLeitura, NadaAbriu } from "./AvisoDeLeitura";
import { CalendarioDoMes } from "./CalendarioDoMes";
import { CartaoDeTreino } from "./CartaoDeTreino";
import type { Leitura } from "./useTreinosGuardados";

type Props = {
  leitura: Leitura;
  /** Nulo enquanto a página ainda não está no aparelho de ninguém. */
  agora: Agora | null;
  aoTentar: () => void;
  /** Com o dia, quando a pessoa já escolheu um. */
  aoMarcar: (dia?: Dia) => void;
  /** A pessoa pode marcar treinos neste lugar. */
  podeMarcar?: boolean;
  /** Troca de equipe, para quem tem uma. */
  lugar?: ReactNode;
  /** Embaixo do título, sem rolar com a lista. */
  faixa?: ReactNode;
  /** No começo da lista. */
  pendentes?: ReactNode;
  /** No lugar do calendário, quando a equipe nunca abriu aqui. */
  semCopia?: ReactNode;
  /** De que equipe eles são. Sem ela, do aparelho. */
  equipeId?: string;
};

export function TelaDeTreinos(props: Props) {
  const { leitura, agora, aoTentar, aoMarcar, podeMarcar = true } = props;
  const { lugar, faixa, pendentes, semCopia, equipeId } = props;
  const margens = useSafeAreaInsets();
  return (
    <View style={estilos.tela}>
      <StatusBar style="dark" />
      <Coluna style={{ paddingTop: margens.top }}>
        <View style={estilos.topo}>
          <Texto role="heading" aria-level={1} tamanho={26} peso={800} style={estilos.titulo}>
            Treinos
          </Texto>
          {lugar}
          {podeMarcar && (
            <Link href="/treinos/novo" asChild>
              <Pressable aria-label="Marcar treino" style={estilos.marcar}>
                <Icone nome="mais" cor={cores.cartao} espessura={2.4} />
              </Pressable>
            </Link>
          )}
        </View>
        {faixa && <View style={estilos.faixa}>{faixa}</View>}
        {leitura === "falhou" || leitura === "faltou parte" ? (
          <View style={estilos.recado}>
            <NadaAbriu motivo={leitura} aoTentar={aoTentar} />
          </View>
        ) : leitura === "lendo" || agora === null ? (
          <View style={estilos.recado}>
            <Carregando texto="Abrindo os treinos…" />
          </View>
        ) : semCopia ? (
          <View style={estilos.recado}>{semCopia}</View>
        ) : (
          <Agenda
            // Em outro lugar, o mês e o dia tocado recomeçam.
            key={equipeId}
            guardados={leitura}
            agora={agora}
            aoMarcar={podeMarcar ? aoMarcar : null}
            pendentes={pendentes}
            naEquipe={equipeId !== undefined}
          />
        )}
      </Coluna>
    </View>
  );
}

type AgendaProps = Pick<Props, "pendentes"> & {
  guardados: TreinosGuardados;
  agora: Agora;
  naEquipe: boolean;
  /** Nulo para quem só vê. */
  aoMarcar: Props["aoMarcar"] | null;
};

/** O mês em cima e, embaixo, os próximos treinos ou os do dia tocado. */
function Agenda({ guardados, agora, naEquipe, aoMarcar, pendentes }: AgendaProps) {
  const treinos = guardados.bons;
  const [mes, setMes] = useState(mesDe(agora.dia));
  const [tocado, setTocado] = useState<Dia | null>(null);
  const proximos = acharProximos(treinos, agora);
  // Um que não abriu pode ser o próximo: com ele no aparelho, a tela não diz que não há nenhum.
  const haFechados = guardados.danificados.length + guardados.futuros.length > 0;
  const listados = tocado ? acharDoDia(treinos, tocado) : proximos;

  function trocarMes(novo: string) {
    setMes(novo);
    setTocado(null);
  }

  return (
    <>
      <View style={estilos.calendario}>
        <CalendarioDoMes
          mes={mes}
          aoTrocarMes={trocarMes}
          hoje={agora.dia}
          marcado={tocado ?? proximos[0]?.dia ?? null}
          dizerMarcado="mostrado abaixo"
          treinos={treinos}
          aoTocar={setTocado}
        />
      </View>
      <View style={estilos.titulos} aria-live="polite">
        <Texto role="heading" aria-level={2} tamanho={17} peso={800} style={estilos.subtitulo}>
          {tocado
            ? nomearDia(tocado, agora.dia)
            : proximos.length > 0 || haFechados
              ? "Próximos"
              : SEM_NENHUM.titulo}
        </Texto>
        {tocado !== null && (
          <Pressable role="button" onPress={() => setTocado(null)} style={estilos.proximos}>
            <Texto tamanho={14} peso={700} cor={cores.azul}>
              Ver próximos
            </Texto>
          </Pressable>
        )}
      </View>
      <ScrollView testID="lista-de-treinos" contentContainerStyle={estilos.lista}>
        {pendentes}
        <AvisoDeLeitura {...guardados} naEquipe={naEquipe} />
        {listados.map((treino) => (
          <CartaoDeTreino key={treino.id} treino={treino} agora={agora} />
        ))}
        {tocado && listados.length === 0 && (
          <Vazio
            texto="Nenhum treino neste dia."
            acao={
              aoMarcar && <Botao aoTocar={() => aoMarcar(tocado)}>Marcar treino neste dia</Botao>
            }
          />
        )}
        {!tocado && proximos.length === 0 && (
          <Vazio
            texto={aoMarcar ? SEM_NENHUM.texto : SEM_NENHUM.paraQuemVe}
            acao={
              aoMarcar && (
                <Botao aoTocar={() => aoMarcar()}>
                  {treinos.length === 0 && !haFechados
                    ? "Marcar o primeiro treino"
                    : "Marcar treino"}
                </Botao>
              )
            }
          />
        )}
      </ScrollView>
    </>
  );
}

const SEM_NENHUM = {
  titulo: "Nenhum treino marcado",
  texto: "Escolha um dia e junte as táticas que vão para a quadra.",
  paraQuemVe: "Quando o técnico marcar, ele aparece aqui.",
};

function Vazio({ texto, acao }: { texto: string; acao: ReactNode }) {
  return (
    <View style={estilos.vazio}>
      <Texto cor={cores.suave}>{texto}</Texto>
      {acao}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  topo: {
    // A do botão de marcar, que só alguns têm.
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  // Quem encolhe é o nome da equipe, ao lado.
  titulo: { flexGrow: 1, flexShrink: 0, letterSpacing: -0.5 },
  subtitulo: { flex: 1, letterSpacing: -0.5 },
  marcar: {
    width: 48,
    height: 48,
    borderRadius: raios.botao,
    backgroundColor: cores.azul,
    alignItems: "center",
    justifyContent: "center",
  },
  recado: { paddingHorizontal: 20 },
  faixa: { paddingHorizontal: 20, paddingBottom: 8 },
  // A folga lateral é pouca para cada dia ter 44 px de largura já no celular de 360.
  calendario: {
    marginHorizontal: 20,
    paddingHorizontal: 6,
    paddingBottom: 6,
    borderRadius: raios.cartao,
    backgroundColor: cores.cartao,
    boxShadow: "0 1px 2px rgba(12,27,51,0.08)",
  },
  titulos: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  proximos: { minHeight: alturas.toque, justifyContent: "center" },
  lista: { paddingHorizontal: 20, paddingBottom: 8, gap: 8 },
  vazio: { gap: 8 },
});
