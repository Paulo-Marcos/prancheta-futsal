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
};

export function TelaDeTaticas({ taticas, marcas = SEM_MARCAS, convite }: Props) {
  const margens = useSafeAreaInsets();
  const [procura, setProcura] = useState(SEM_FILTRO);
  // Tirar a etiqueta põe um cartão debaixo do dedo, e o segundo de um toque duplo o abriria.
  const { surda, ensurdecer } = useSurdez();
  const { busca, mostrar } = procura;
  const naLista = tirarArquivadas(taticas, marcas.arquivadas);
  const temArquivadas = naLista.length < taticas.length;
  // A última voltou para a lista: não há mais o que mostrar em Arquivadas.
  if (mostrar === "arquivadas" && !temArquivadas) setProcura({ ...procura, mostrar: "todas" });
  const achadas = procurarNaLista(taticas, marcas, procura);
  const vazia = achadas.length === 0 ? explicarBuscaVazia(procura, naLista.length === 0) : null;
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
            <NovaTatica />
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
          style={{ pointerEvents: surda ? "none" : "auto" }}
          contentContainerStyle={[estilos.lista, { paddingBottom: 16 + margens.bottom }]}
        >
          {!procurando && convite}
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
        </ScrollView>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  topo: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10, gap: 10 },
  linha: { flexDirection: "row", alignItems: "center", gap: 10 },
  titulo: { flex: 1, letterSpacing: -0.5 },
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
