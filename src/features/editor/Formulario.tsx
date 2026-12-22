import { useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import type { Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Botao } from "@/compartilhado/controles/Botao";
import { Chips } from "@/compartilhado/controles/Chips";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo } from "@/compartilhado/controles/Topo";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import { NovoTipo } from "./NovoTipo";

type Props = {
  titulo: string;
  volta?: { para: Href; nome: string };
  /** Fica sempre à vista, no pé da tela. */
  acao?: { nome: string; aoTocar: () => void };
  children: ReactNode;
};

/** Tela de preencher: topo, campos que rolam e a ação presa embaixo. */
export function Formulario({ titulo, volta, acao, children }: Props) {
  const margens = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={estilos.tela}
    >
      <Coluna style={{ paddingBottom: margens.bottom }}>
        <Topo titulo={titulo} volta={volta} />
        <ScrollView
          contentContainerStyle={estilos.campos}
          keyboardShouldPersistTaps="handled"
          style={estilos.rolagem}
        >
          {children}
        </ScrollView>
        {acao && (
          <View style={estilos.rodape}>
            <Botao aoTocar={acao.aoTocar}>{acao.nome}</Botao>
          </View>
        )}
      </Coluna>
    </KeyboardAvoidingView>
  );
}

export function Grupo({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <View style={estilos.grupo}>
      <Texto tamanho={14} peso={700}>
        {nome}
      </Texto>
      {children}
    </View>
  );
}

type TipoProps = {
  tipos: readonly string[];
  tipo: string;
  aoEscolher: (tipo: string) => void;
  /** Diz se guardou. */
  aoCriar: (tipo: string) => Promise<boolean>;
};

export function EscolhaDeTipo({ tipos, tipo, aoEscolher, aoCriar }: TipoProps) {
  const [criando, setCriando] = useState(false);

  async function criar(novo: string): Promise<boolean> {
    const guardou = await aoCriar(novo);
    if (guardou) {
      aoEscolher(novo);
      setCriando(false);
    }
    return guardou;
  }

  return (
    <Grupo nome="Tipo">
      <Chips
        rotulo="Tipo"
        opcoes={tipos.map((este) => ({ valor: este, nome: este }))}
        escolhida={tipo}
        aoEscolher={aoEscolher}
        style={estilos.quebra}
        fim={
          <Pressable role="button" onPress={() => setCriando(true)} style={estilos.novo}>
            <Icone nome="mais" cor={cores.azul} tamanho={18} espessura={2.6} />
            <Texto tamanho={14} peso={600} cor={cores.azul}>
              Novo tipo
            </Texto>
          </Pressable>
        }
      />
      {criando && (
        <NovoTipo existentes={tipos} aoCriar={criar} aoFechar={() => setCriando(false)} />
      )}
    </Grupo>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  rolagem: { flex: 1 },
  campos: { padding: 20, gap: 20 },
  rodape: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 },
  grupo: { gap: 8 },
  quebra: { flexWrap: "wrap" },
  novo: {
    minHeight: alturas.toque,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: 12,
    paddingRight: 16,
    borderRadius: raios.chip,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: cores.contorno,
    backgroundColor: cores.cartao,
  },
});
