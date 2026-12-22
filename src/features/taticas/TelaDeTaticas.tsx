import { Link } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Chips } from "@/compartilhado/controles/Chips";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores, fontes, raios } from "@/compartilhado/tema/tema";
import { filtrarTaticas, type Filtro, type Tatica } from "@/dominio/tatica/tatica";
import { ordenarTipos } from "@/dominio/tatica/tipos";
import { explicarBuscaVazia } from "./buscaVazia";
import { CartaoDeTatica } from "./CartaoDeTatica";

const SEM_FILTRO: Filtro = { busca: "", tipo: null };

type Props = {
  equipe: string;
  taticas: readonly Tatica[];
  /** Abre a lista enquanto ninguém está procurando. */
  convite?: ReactNode;
};

export function TelaDeTaticas({ equipe, taticas, convite }: Props) {
  const margens = useSafeAreaInsets();
  const [filtro, setFiltro] = useState(SEM_FILTRO);
  const achadas = filtrarTaticas(taticas, filtro);
  const vazia = achadas.length === 0 ? explicarBuscaVazia(filtro) : null;
  // O escolhido fica, mesmo que a última tática dele tenha mudado de tipo no editor.
  const tipos = ordenarTipos([
    ...taticas.map(({ tipo }) => tipo),
    ...(filtro.tipo ? [filtro.tipo] : []),
  ]);
  const procurando = filtro.busca !== "" || filtro.tipo !== null;

  return (
    <View style={estilos.tela}>
      <StatusBar style="dark" />
      <Coluna style={{ paddingTop: margens.top }}>
        <View style={estilos.topo}>
          <View style={estilos.nomes}>
            <Texto tamanho={14} peso={600} cor={cores.suave} style={estilos.equipe}>
              {equipe}
            </Texto>
            <Texto role="heading" aria-level={1} tamanho={30} peso={800} style={estilos.titulo}>
              Táticas
            </Texto>
          </View>
          <Link href="/criar" asChild>
            <Pressable aria-label="Criar tática" style={estilos.criar}>
              <Icone nome="mais" cor={cores.cartao} espessura={2.4} />
            </Pressable>
          </Link>
        </View>
        <View style={estilos.filtros}>
          <View>
            <View style={estilos.lupa}>
              <Icone nome="busca" cor={cores.suave} tamanho={22} />
            </View>
            <TextInput
              aria-label="Buscar tática"
              placeholder="Buscar tática"
              placeholderTextColor={cores.suave}
              inputMode="search"
              autoCorrect={false}
              value={filtro.busca}
              onChangeText={(busca) => setFiltro({ ...filtro, busca })}
              style={estilos.campo}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={estilos.tipos}
            contentContainerStyle={estilos.fimDosTipos}
          >
            <Chips
              rotulo="Tipo de tática"
              opcoes={[
                { valor: null, nome: "Todas" },
                ...tipos.map((tipo) => ({ valor: tipo, nome: tipo })),
              ]}
              escolhida={filtro.tipo}
              aoEscolher={(tipo) => setFiltro({ ...filtro, tipo })}
            />
          </ScrollView>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[estilos.lista, { paddingBottom: 16 + margens.bottom }]}
        >
          {!procurando && convite}
          {achadas.map((tatica) => (
            <CartaoDeTatica key={tatica.id} tatica={tatica} />
          ))}
          <View aria-live="polite">
            {vazia && (
              <Aviso
                icone="busca"
                titulo={vazia.titulo}
                texto={vazia.texto}
                acao={{
                  nome: vazia.saida,
                  aoTocar: () => setFiltro(vazia.filtro),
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
  topo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  nomes: { flex: 1 },
  criar: {
    width: 48,
    height: 48,
    borderRadius: raios.botao,
    backgroundColor: cores.azul,
    alignItems: "center",
    justifyContent: "center",
  },
  equipe: { lineHeight: 24 },
  titulo: { lineHeight: 33, letterSpacing: -0.6 },
  filtros: { paddingHorizontal: 20, gap: 12 },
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
  // A folga vertical dá lugar ao anel de foco, que a rolagem cortaria.
  tipos: { marginHorizontal: -20, marginVertical: -6, flexGrow: 0 },
  fimDosTipos: { paddingHorizontal: 20, paddingVertical: 6 },
  lista: { paddingHorizontal: 20, paddingTop: 16, gap: 12 },
});
