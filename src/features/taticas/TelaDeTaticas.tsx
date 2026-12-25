import { StatusBar } from "expo-status-bar";
import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useSurdez } from "@/compartilhado/controles/useEcoDoToque";
import { alturas, cores, fontes, raios } from "@/compartilhado/tema/tema";
import {
  procurarNaLista,
  SEM_MARCAS,
  tipoMostrado,
  tirarArquivadas,
  type Marcas,
  type Procura,
} from "@/dominio/tatica/lista";
import type { Tatica } from "@/dominio/tatica/tatica";
import { ordenarTipos } from "@/dominio/tatica/tipos";
import { explicarBuscaVazia } from "./buscaVazia";
import { CartaoDeTatica } from "./CartaoDeTatica";
import { NovaTatica } from "./compartilhar/NovaTatica";
import { EtiquetaDoFiltro, FiltroDaLista } from "./FiltroDaLista";

const SEM_FILTRO: Procura = { busca: "", mostrar: "todas" };

type Props = {
  taticas: readonly Tatica[];
  marcas?: Marcas;
  /** Abre a lista enquanto ninguém está procurando. */
  convite?: ReactNode;
  /** Fecha a lista, seja qual for a procura. Sem tática nenhuma não há lista: a tela é a do aviso. */
  fim?: ReactNode;
  /** Algo de fora acabou de mudar a lista debaixo do dedo. */
  semToque?: boolean;
  /** De que equipe são, ou "celular". O que se procurava num lugar não vale no outro. */
  onde?: string;
  /** Troca de equipe, para quem tem uma. */
  lugar?: ReactNode;
  /** A pessoa pode pôr táticas neste lugar. */
  podeCriar?: boolean;
  /** Entre a busca e a lista, sem rolar com ela. */
  faixa?: ReactNode;
  /** No lugar da lista quando não há nenhuma tática, nem arquivada. */
  vazio?: ReactNode;
};

export function TelaDeTaticas(props: Props) {
  const {
    taticas,
    marcas = SEM_MARCAS,
    convite,
    fim,
    semToque = false,
    onde,
    lugar,
    podeCriar = true,
    faixa,
    vazio,
  } = props;
  const margens = useSafeAreaInsets();
  const [procura, setProcura] = useState(SEM_FILTRO);
  const [procurouEm, setProcurouEm] = useState(onde);
  if (onde !== undefined && onde !== procurouEm) {
    setProcurouEm(onde);
    if (procurouEm !== undefined) setProcura(SEM_FILTRO);
  }
  // Tirar a etiqueta põe um cartão debaixo do dedo, e o segundo de um toque duplo o abriria.
  const { surda, ensurdecer } = useSurdez();
  const { busca, mostrar } = procura;
  const naLista = tirarArquivadas(taticas, marcas.arquivadas);
  const temArquivadas = naLista.length < taticas.length;
  // A última voltou para a lista: não há mais o que mostrar em Arquivadas.
  if (mostrar === "arquivadas" && !temArquivadas) setProcura({ ...procura, mostrar: "todas" });
  const achadas = procurarNaLista(taticas, marcas, procura);
  const semNenhuma = vazio !== undefined && taticas.length === 0;
  const vazia =
    achadas.length === 0 && !semNenhuma ? explicarBuscaVazia(procura, naLista.length === 0) : null;
  const escolhido = tipoMostrado(mostrar);
  // O escolhido fica, mesmo que a última tática dele tenha mudado de tipo no editor.
  const tipos = ordenarTipos([
    ...naLista.map(({ tipo }) => tipo),
    ...(escolhido ? [escolhido] : []),
  ]);
  const procurando = busca !== "" || mostrar !== "todas";

  function alargar(nova: Procura) {
    ensurdecer();
    setProcura(nova);
  }

  return (
    <View style={estilos.tela}>
      <StatusBar style="dark" />
      <Coluna style={{ paddingTop: margens.top }}>
        <View style={estilos.topo}>
          <View style={estilos.linha}>
            <Texto role="heading" aria-level={1} tamanho={26} peso={800} style={estilos.titulo}>
              Táticas
            </Texto>
            {lugar}
            {podeCriar && <NovaTatica />}
          </View>
          <View style={estilos.linha}>
            <View style={estilos.busca}>
              <View style={estilos.lupa}>
                <Icone nome="busca" cor={cores.suave} tamanho={22} />
              </View>
              <TextInput
                aria-label="Buscar tática"
                placeholder="Buscar tática"
                placeholderTextColor={cores.suave}
                inputMode="search"
                autoCorrect={false}
                value={busca}
                onChangeText={(texto) => setProcura({ ...procura, busca: texto })}
                style={estilos.campo}
              />
            </View>
            <FiltroDaLista
              tipos={tipos}
              temArquivadas={temArquivadas}
              escolhido={mostrar}
              aoEscolher={(nova) => setProcura({ ...procura, mostrar: nova })}
              contar={(outra) =>
                procurarNaLista(taticas, marcas, { ...procura, mostrar: outra }).length
              }
            />
          </View>
          {faixa}
        </View>
        {mostrar !== "todas" && (
          <View style={estilos.etiqueta}>
            <EtiquetaDoFiltro
              mostrar={mostrar}
              aoTirar={() => alargar({ ...procura, mostrar: "todas" })}
            />
          </View>
        )}
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{ pointerEvents: surda || semToque ? "none" : "auto" }}
          contentContainerStyle={[estilos.lista, { paddingBottom: 16 + margens.bottom }]}
        >
          {!procurando && convite}
          {semNenhuma && vazio}
          {achadas.map((tatica) => (
            <CartaoDeTatica
              key={tatica.id}
              tatica={tatica}
              estudada={marcas.estudadas.has(tatica.id)}
            />
          ))}
          <View aria-live="polite">
            {vazia && (
              <Aviso
                icone={vazia.icone}
                titulo={vazia.titulo}
                texto={vazia.texto}
                acao={{
                  nome: vazia.saida,
                  aoTocar: () => alargar(vazia.procura),
                  tipo: "secundario",
                }}
              />
            )}
          </View>
          {taticas.length > 0 && fim}
        </ScrollView>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  topo: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10, gap: 10 },
  // Com a altura do mais: quem não pode criar não o tem, e o título fica no mesmo lugar.
  linha: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 },
  // Quem encolhe é o nome da equipe, ao lado.
  titulo: { flexGrow: 1, flexShrink: 0, letterSpacing: -0.5 },
  busca: { flex: 1 },
  lupa: { position: "absolute", left: 14, top: 13, zIndex: 1, pointerEvents: "none" },
  campo: {
    height: alturas.campo,
    paddingLeft: 46,
    paddingRight: 14,
    borderRadius: raios.campo,
    borderWidth: 1.5,
    borderColor: cores.contorno,
    backgroundColor: cores.cartao,
    fontFamily: fontes[400],
    fontSize: 16,
    color: cores.tinta,
  },
  etiqueta: { paddingHorizontal: 20, paddingBottom: 6 },
  lista: { paddingHorizontal: 20, paddingTop: 4, gap: 10 },
});
