import { Link } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { alturas, cores } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";
import { Aprender } from "./Aprender";
import { Treinar } from "./Treinar";
import { usePosicaoEscolhida } from "./usePosicaoEscolhida";

type Modo = "aprender" | "treinar";

/** A variante e a posição valem para os dois modos: treina-se o que se acabou de ver. */
export function TelaDaTatica({ tatica }: { tatica: Tatica }) {
  const margens = useSafeAreaInsets();
  const [modo, setModo] = useState<Modo>("aprender");
  const [varianteId, setVarianteId] = useState(tatica.variantes[0].id);
  const [posicao, escolherPosicao] = usePosicaoEscolhida();
  const variante = tatica.variantes.find(({ id }) => id === varianteId) ?? tatica.variantes[0];

  return (
    <View style={estilos.tela}>
      <StatusBar style="light" />
      <Coluna style={{ backgroundColor: cores.cartao, paddingBottom: margens.bottom }}>
        <View style={[estilos.topo, { paddingTop: margens.top }]}>
          <View style={estilos.titulo}>
            <Link href="/" dismissTo asChild>
              <Pressable aria-label="Voltar para Táticas" style={estilos.voltar}>
                <Icone nome="volta" cor={cores.cartao} />
              </Pressable>
            </Link>
            <Texto
              role="heading"
              aria-level={1}
              tamanho={18}
              peso={700}
              cor={cores.cartao}
              numberOfLines={1}
              style={estilos.nome}
            >
              {tatica.nome}
            </Texto>
          </View>
          <Abas modo={modo} aoTrocar={setModo} />
        </View>
        <ScrollView contentContainerStyle={estilos.conteudo}>
          {modo === "treinar" && posicao ? (
            <Treinar
              variante={variante}
              posicao={posicao}
              aoEscolherPosicao={escolherPosicao}
              aoRever={() => setModo("aprender")}
            />
          ) : (
            <Aprender
              tatica={tatica}
              variante={variante}
              aoEscolherVariante={setVarianteId}
              posicao={posicao}
              aoEscolherPosicao={escolherPosicao}
            />
          )}
        </ScrollView>
      </Coluna>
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
  topo: { backgroundColor: cores.marinho },
  titulo: {
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
  },
  voltar: {
    width: alturas.toque,
    height: alturas.toque,
    alignItems: "center",
    justifyContent: "center",
  },
  nome: { flex: 1 },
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
});
