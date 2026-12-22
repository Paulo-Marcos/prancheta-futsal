import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Botao } from "@/compartilhado/controles/Botao";
import { Chips } from "@/compartilhado/controles/Chips";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { IconeDoApp } from "@/compartilhado/quadra/IconeDoApp";
import { cores, raios } from "@/compartilhado/tema/tema";
import { ROTEIROS, type Aparelho } from "./passos";

const APARELHOS = [
  { valor: "iphone", nome: "iPhone" },
  { valor: "android", nome: "Android" },
] as const;

export function TelaDeInstalar() {
  const margens = useSafeAreaInsets();
  const [aparelho, setAparelho] = useState<Aparelho>("iphone");
  const { titulo, passos } = ROTEIROS[aparelho];

  return (
    <View style={estilos.tela}>
      <StatusBar style="dark" />
      <Coluna style={{ paddingTop: margens.top, paddingBottom: margens.bottom }}>
        <ScrollView contentContainerStyle={estilos.conteudo}>
          <View style={estilos.marca}>
            <IconeDoApp />
            <View style={estilos.nome}>
              <Texto role="heading" aria-level={1} tamanho={28} peso={800} style={estilos.titulo}>
                Prancheta
              </Texto>
              <Texto tamanho={16} cor={cores.suave} style={estilos.promessa}>
                As táticas da sua equipe na tela inicial do celular
              </Texto>
            </View>
          </View>
          <Chips
            rotulo="Seu celular"
            opcoes={APARELHOS}
            escolhida={aparelho}
            aoEscolher={setAparelho}
            iguais
            style={estilos.aparelhos}
          />
          <View style={estilos.cartao}>
            <Texto role="heading" aria-level={2} tamanho={18} peso={800} style={estilos.roteiro}>
              {titulo}
            </Texto>
            <View role="list">
              {passos.map(({ texto, icone }, i) => (
                <View role="listitem" key={texto} style={estilos.passo}>
                  <View style={estilos.numero}>
                    <Texto peso={800} cor={cores.cartao}>
                      {i + 1}
                    </Texto>
                  </View>
                  <Texto tamanho={16} style={estilos.instrucao}>
                    {texto}
                  </Texto>
                  {icone && (
                    <View style={estilos.icone}>
                      <Icone nome={icone} cor={cores.marinho} />
                    </View>
                  )}
                </View>
              ))}
            </View>
          </View>
          <Texto cor={cores.suave} style={estilos.nota}>
            O app se atualiza sozinho.
          </Texto>
          <Botao tipo="secundario" aoTocar={() => router.replace("/")} style={estilos.saida}>
            Usar no navegador mesmo
          </Botao>
        </ScrollView>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 36, paddingBottom: 24 },
  marca: { flexDirection: "row", alignItems: "center", gap: 18 },
  nome: { flex: 1 },
  titulo: { letterSpacing: -0.5 },
  promessa: { marginTop: 2 },
  aparelhos: { marginTop: 28 },
  cartao: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    borderRadius: raios.cartao,
    backgroundColor: cores.cartao,
  },
  roteiro: { lineHeight: 20, marginBottom: 12 },
  passo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: cores.linha,
  },
  numero: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: cores.marinho,
    alignItems: "center",
    justifyContent: "center",
  },
  instrucao: { flex: 1, lineHeight: 21.6 },
  icone: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: cores.azulClaro,
    alignItems: "center",
    justifyContent: "center",
  },
  nota: { marginTop: 16 },
  saida: { marginTop: "auto" },
});
