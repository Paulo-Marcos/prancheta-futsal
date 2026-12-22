import { Link, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alturas, cores, raios } from "../tema/tema";
import { Icone } from "./Icone";
import { Texto } from "./Texto";

export type Volta = { para: Href; nome: string };

type Props = {
  titulo: string;
  apoio?: string;
  /** Para onde a seta leva. Sem isto, para a lista. */
  volta?: Volta;
  /** Presente quando o título abre uma escolha, como a de variante. */
  trocar?: { rotulo: string; aoTocar: () => void };
  /** Botão no canto direito. */
  acao?: ReactNode;
  children?: ReactNode;
};

const LISTA = { para: "/", nome: "Voltar para Táticas" } as const;

/** Faixa marinho com a volta, o nome do que está aberto e uma ação. */
export function Topo({ titulo, apoio, volta = LISTA, trocar, acao, children }: Props) {
  const margens = useSafeAreaInsets();
  const nome = <Nome titulo={titulo} apoio={apoio} comEscolha={trocar !== undefined} />;
  return (
    <View role="banner" style={[estilos.topo, { paddingTop: margens.top }]}>
      <StatusBar style="light" />
      <View style={estilos.linha}>
        <Link href={volta.para} dismissTo asChild>
          <Pressable aria-label={volta.nome} style={estilos.voltar}>
            <Icone nome="volta" cor={cores.cartao} />
          </Pressable>
        </Link>
        {trocar ? (
          <Pressable
            role="button"
            aria-label={trocar.rotulo}
            onPress={trocar.aoTocar}
            style={[estilos.nome, estilos.escolha]}
          >
            {nome}
          </Pressable>
        ) : (
          <View style={estilos.nome}>{nome}</View>
        )}
        {acao}
      </View>
      {children}
    </View>
  );
}

type NomeProps = Pick<Props, "titulo" | "apoio"> & { comEscolha: boolean };

function Nome({ titulo, apoio, comEscolha }: NomeProps) {
  return (
    <>
      <Texto
        role="heading"
        aria-level={1}
        tamanho={18}
        peso={700}
        cor={cores.cartao}
        numberOfLines={1}
        style={estilos.titulo}
      >
        {titulo}
      </Texto>
      {apoio !== undefined && (
        <View style={estilos.linhaDeApoio}>
          <Texto
            tamanho={14}
            peso={500}
            cor={cores.suaveNoMarinho}
            numberOfLines={1}
            style={estilos.apoio}
          >
            {apoio}
          </Texto>
          {comEscolha && (
            <Icone nome="abre" cor={cores.suaveNoMarinho} tamanho={14} espessura={2.6} />
          )}
        </View>
      )}
    </>
  );
}

const estilos = StyleSheet.create({
  topo: { backgroundColor: cores.marinho },
  linha: { height: 60, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8 },
  voltar: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: raios.botao,
    alignItems: "center",
    justifyContent: "center",
  },
  nome: { flex: 1 },
  escolha: { minHeight: alturas.toque, justifyContent: "center" },
  titulo: { lineHeight: 21.6 },
  linhaDeApoio: { flexDirection: "row", alignItems: "center", gap: 4 },
  apoio: { lineHeight: 18.2, flexShrink: 1 },
});
