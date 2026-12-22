import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ficha } from "@/compartilhado/controles/Chips";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import { limparLinha } from "@/dominio/tatica/textos";
import type { GrupoDeTipos } from "@/dominio/tatica/tipos";
import { NovoTipo } from "./NovoTipo";

type Props = {
  grupos: readonly GrupoDeTipos[];
  tipo: string;
  aoEscolher: (tipo: string) => void;
  /** Diz se guardou. */
  aoCriar: (tipo: string) => Promise<boolean>;
};

/** Um campo que abre a folha de tipos. São muitos para ficarem à vista no formulário. */
export function EscolhaDeTipo({ grupos, tipo, aoEscolher, aoCriar }: Props) {
  const [folha, setFolha] = useState<"escolher" | "criar" | null>(null);
  const fechar = () => setFolha(null);
  const marcado = limparLinha(tipo);

  function escolher(novo: string) {
    aoEscolher(novo);
    fechar();
  }

  async function criar(novo: string): Promise<boolean> {
    const guardou = await aoCriar(novo);
    if (guardou) escolher(novo);
    return guardou;
  }

  return (
    <View style={estilos.campo}>
      <Texto tamanho={14} peso={700}>
        Tipo
      </Texto>
      <Pressable
        role="button"
        aria-label={`Tipo: ${tipo}. Trocar`}
        onPress={() => setFolha("escolher")}
        style={estilos.caixa}
      >
        <Texto tamanho={16} numberOfLines={1} style={estilos.valor}>
          {tipo}
        </Texto>
        <Icone nome="abre" cor={cores.tinta} tamanho={20} espessura={2.4} />
      </Pressable>
      {folha === "escolher" && (
        <Gaveta titulo="Tipo da tática" comFechar aoFechar={fechar}>
          {grupos.map(({ nome, tipos }) => (
            <View key={nome} role="group" aria-label={nome} style={estilos.grupo}>
              <Texto tamanho={14} peso={700} cor={cores.suave}>
                {nome}
              </Texto>
              <View style={estilos.fichas}>
                {tipos.map((este) => (
                  <Ficha
                    key={este}
                    role="button"
                    aria-label={este === marcado ? `${este}, marcado` : este}
                    nome={este}
                    marcada={este === marcado}
                    onPress={() => escolher(este)}
                  />
                ))}
              </View>
            </View>
          ))}
          <Pressable role="button" onPress={() => setFolha("criar")} style={estilos.novo}>
            <Icone nome="mais" cor={cores.azul} tamanho={18} espessura={2.6} />
            <Texto tamanho={14} peso={600} cor={cores.azul}>
              Novo tipo
            </Texto>
          </Pressable>
        </Gaveta>
      )}
      {folha === "criar" && (
        <NovoTipo
          existentes={grupos.flatMap(({ tipos }) => tipos)}
          aoCriar={criar}
          aoFechar={fechar}
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  campo: { gap: 6 },
  caixa: {
    height: alturas.campo,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: cores.contorno,
    backgroundColor: cores.cartao,
  },
  valor: { flex: 1 },
  grupo: { gap: 8 },
  fichas: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  novo: {
    alignSelf: "flex-start",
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
