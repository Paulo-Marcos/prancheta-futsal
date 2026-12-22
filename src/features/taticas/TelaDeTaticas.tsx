import { Link } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores, fontes, raios } from "@/compartilhado/tema/tema";
import { filtrarTaticas, type Filtro, type Tatica } from "@/dominio/tatica/tatica";
import { ordenarTipos } from "@/dominio/tatica/tipos";
import { explicarBuscaVazia } from "./buscaVazia";
import { CartaoDeTatica } from "./CartaoDeTatica";
import { FiltroDeTipo } from "./FiltroDeTipo";

const SEM_FILTRO: Filtro = { busca: "", tipo: null };

type Props = {
  taticas: readonly Tatica[];
  /** Abre a lista enquanto ninguém está procurando. */
  convite?: ReactNode;
};

export function TelaDeTaticas({ taticas, convite }: Props) {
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
          <View style={estilos.linha}>
            <Texto role="heading" aria-level={1} tamanho={26} peso={800} style={estilos.titulo}>
              Táticas
            </Texto>
            <Link href="/criar" asChild>
              <Pressable aria-label="Criar tática" style={estilos.criar}>
                <Icone nome="mais" cor={cores.cartao} espessura={2.4} />
              </Pressable>
            </Link>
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
                value={filtro.busca}
                onChangeText={(busca) => setFiltro({ ...filtro, busca })}
                style={estilos.campo}
              />
            </View>
            <FiltroDeTipo
              tipos={tipos}
              escolhido={filtro.tipo}
              aoEscolher={(tipo) => setFiltro({ ...filtro, tipo })}
              contar={(tipo) => filtrarTaticas(taticas, { ...filtro, tipo }).length}
            />
          </View>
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
  topo: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10, gap: 10 },
  linha: { flexDirection: "row", alignItems: "center", gap: 10 },
  criar: {
    width: 48,
    height: 48,
    borderRadius: raios.botao,
    backgroundColor: cores.azul,
    alignItems: "center",
    justifyContent: "center",
  },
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
  lista: { paddingHorizontal: 20, paddingTop: 4, gap: 10 },
});
