import { Link, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alturas, cores, raios } from "../tema/tema";
import { Icone } from "./Icone";
import { Texto } from "./Texto";

/** Uma seta que leva a outro endereço, ou que só fecha uma etapa desta mesma tela. */
export type Volta = { nome: string } & ({ para: Href } | { aoTocar: () => void });

type Props = {
  titulo: string;
  apoio?: string;
  /** O que a seta faz. Sem isto, leva à lista. Nula, não há seta. */
  volta?: Volta | null;
  /** Presente quando o título abre uma escolha, como a de variante. */
  trocar?: { rotulo: string; aoTocar: () => void };
  /** Botão no canto direito. */
  acao?: ReactNode;
};

const LISTA = { para: "/", nome: "Voltar para Táticas" } as const;

/** Faixa marinho com a volta, o nome do que está aberto e uma ação. */
export function Topo({ titulo, apoio, volta = LISTA, trocar, acao }: Props) {
  const margens = useSafeAreaInsets();
  const nome = <Nome titulo={titulo} apoio={apoio} comEscolha={trocar !== undefined} />;
  return (
    <View role="banner" style={[estilos.topo, { paddingTop: margens.top }]}>
      <StatusBar style="light" />
      <View style={[estilos.linha, !volta && estilos.semSeta]}>
        {volta && <Seta volta={volta} />}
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
    </View>
  );
}

function Seta({ volta }: { volta: Volta }) {
  const icone = <Icone nome="volta" cor={cores.cartao} />;
  if ("aoTocar" in volta) {
    return (
      <Pressable
        role="button"
        aria-label={volta.nome}
        onPress={volta.aoTocar}
        style={estilos.voltar}
      >
        {icone}
      </Pressable>
    );
  }
  return (
    <Link href={volta.para} dismissTo asChild>
      <Pressable aria-label={volta.nome} style={estilos.voltar}>
        {icone}
      </Pressable>
    </Link>
  );
}

/** Uma ação com nome no canto direito do topo. */
export function BotaoDoTopo({ children, aoTocar }: { children: string; aoTocar: () => void }) {
  return (
    <Pressable role="button" onPress={aoTocar} style={estilos.acao}>
      <Texto peso={700} cor={cores.cartao}>
        {children}
      </Texto>
    </Pressable>
  );
}

type NomeProps = Pick<Props, "titulo" | "apoio"> & { comEscolha: boolean };

function Nome({ titulo, apoio, comEscolha }: NomeProps) {
  return (
    <>
      <Texto
        role="heading"
        aria-level={1}
        tamanho={17}
        peso={700}
        cor={cores.cartao}
        numberOfLines={1}
        style={estilos.titulo}
      >
        {titulo}
      </Texto>
      {apoio !== undefined && (
        <View style={estilos.linhaDeApoio}>
          <Texto tamanho={14} cor={cores.suaveNoMarinho} numberOfLines={1} style={estilos.apoio}>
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
  linha: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingLeft: 4,
    paddingRight: 12,
  },
  semSeta: { paddingLeft: 20 },
  acao: {
    minHeight: alturas.toque,
    paddingHorizontal: 14,
    borderRadius: 12,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  voltar: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: raios.botao,
    alignItems: "center",
    justifyContent: "center",
  },
  nome: { flex: 1 },
  escolha: { minHeight: alturas.toque, justifyContent: "center" },
  titulo: { lineHeight: 20.4 },
  linhaDeApoio: { flexDirection: "row", alignItems: "center", gap: 4 },
  apoio: { lineHeight: 18.2, flexShrink: 1 },
});
