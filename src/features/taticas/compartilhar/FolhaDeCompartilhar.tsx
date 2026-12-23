import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { EnvioDeLink } from "@/compartilhado/controles/EnvioDeLink";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Texto } from "@/compartilhado/controles/Texto";
import { Miniatura } from "@/compartilhado/quadra/Miniatura";
import { cores } from "@/compartilhado/tema/tema";
import { escreverLink } from "@/dominio/link/link";
import type { Tatica } from "@/dominio/tatica/tatica";
import { enderecoCompleto } from "@/infraestrutura/aparelho/compartilhar";

type Props = { tatica: Tatica; aoFechar: () => void };

/** A tática que vai, o que quem recebe consegue fazer com ela e as duas maneiras de mandar. */
export function FolhaDeCompartilhar({ tatica, aoFechar }: Props) {
  const [endereco] = useState(() => montarEndereco(tatica));
  return (
    <Gaveta titulo="Compartilhar" comFechar aoFechar={aoFechar}>
      <Resumo tatica={tatica} />
      {endereco === null ? (
        <Alerta
          titulo="Esta tática não cabe num link"
          texto="Encurte os textos ou deixe menos variantes e tente de novo."
        />
      ) : (
        <EnvioDeLink titulo={tatica.nome} rotulo="Link da tática" endereco={endereco}>
          <Texto tamanho={16} style={estilos.explicacao}>
            Quem abrir o link vê a tática e pode guardar uma cópia. Se você mudar a sua depois,
            envie de novo.
          </Texto>
        </EnvioDeLink>
      )}
    </Gaveta>
  );
}

function montarEndereco(tatica: Tatica): string | null {
  try {
    return enderecoCompleto(escreverLink(tatica));
  } catch {
    return null;
  }
}

function Resumo({ tatica: { nome, capa, variantes } }: { tatica: Tatica }) {
  const passos = contar(variantes[0].desenho.passos.length, "passo");
  return (
    <View style={estilos.resumo}>
      <View style={estilos.miniatura}>
        <Miniatura desenho={variantes[0].desenho} {...capa} />
      </View>
      <View style={estilos.textos}>
        <Texto tamanho={17} peso={700} numberOfLines={2} style={estilos.nome}>
          {nome}
        </Texto>
        <Texto tamanho={14} cor={cores.suave}>
          {variantes.length > 1 ? `${contar(variantes.length, "variante")}, ${passos}` : passos}
        </Texto>
      </View>
    </View>
  );
}

function contar(quantos: number, nome: string): string {
  return `${quantos} ${quantos === 1 ? nome : `${nome}s`}`;
}

const estilos = StyleSheet.create({
  resumo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 8,
    borderRadius: 16,
    backgroundColor: cores.fundo,
  },
  miniatura: { width: 92, height: 88, borderRadius: 10, overflow: "hidden" },
  textos: { flex: 1 },
  nome: { lineHeight: 21.2 },
  explicacao: { lineHeight: 23.2 },
});
