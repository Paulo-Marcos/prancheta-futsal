import { Link, type Href } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EQUIPE_LIGADA } from "@/infraestrutura/equipe/configuracao";
import { cores, LARGURA_DA_COLUNA } from "../tema/tema";
import { Icone, type NomeDeIcone } from "./Icone";
import { Texto } from "./Texto";

type Area = { id: "taticas" | "treinos" | "equipe"; nome: string; icone: NomeDeIcone; para: Href };

const ABAS: readonly Area[] = [
  { id: "taticas", nome: "Táticas", icone: "quadra", para: "/" },
  { id: "treinos", nome: "Treinos", icone: "calendario", para: "/treinos" },
  ...(EQUIPE_LIGADA
    ? [{ id: "equipe", nome: "Equipe", icone: "gente", para: "/equipe" } as const]
    : []),
];

type Props = { aberta: Area["id"]; children: ReactNode };

/** As áreas do app, no pé das telas principais. Quem abre uma tela de dentro sai delas. */
export function ComAbas({ aberta, children }: Props) {
  const margens = useSafeAreaInsets();
  return (
    <View style={estilos.tela}>
      <View style={estilos.conteudo}>{children}</View>
      <View
        role="navigation"
        aria-label="Áreas do app"
        style={[estilos.barra, { paddingBottom: margens.bottom }]}
      >
        <View style={estilos.abas}>
          {ABAS.map(({ id, nome, icone, para }) => (
            <Aba key={id} nome={nome} icone={icone} para={para} aberta={id === aberta} />
          ))}
        </View>
      </View>
    </View>
  );
}

type AbaProps = { nome: string; icone: NomeDeIcone; para: Href; aberta: boolean };

function Aba({ nome, icone, para, aberta }: AbaProps) {
  const cor = aberta ? cores.azul : cores.suave;
  // `dismissTo` volta para a lista que já está aberta por baixo, em vez de empilhar outra.
  return (
    <Link href={para} dismissTo={para === "/"} asChild>
      <Pressable
        aria-label={nome}
        accessibilityState={{ selected: aberta }}
        {...(aberta && PAGINA_ATUAL)}
        style={estilos.aba}
      >
        <Icone nome={icone} cor={cor} espessura={aberta ? 2.4 : 1.8} />
        <Texto tamanho={12} peso={aberta ? 800 : 600} cor={cor}>
          {nome}
        </Texto>
      </Pressable>
    </Link>
  );
}

/** Só existe na web, e os tipos do React Native não o conhecem. */
const PAGINA_ATUAL = { "aria-current": "page" } as object;

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flex: 1 },
  barra: { backgroundColor: cores.cartao, borderTopWidth: 1, borderTopColor: cores.linha },
  abas: {
    height: 59,
    flexDirection: "row",
    width: "100%",
    maxWidth: LARGURA_DA_COLUNA,
    alignSelf: "center",
  },
  aba: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
});
