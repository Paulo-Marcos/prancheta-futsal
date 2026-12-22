import { Pressable, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { PainelLateral } from "@/compartilhado/controles/PainelLateral";
import { Texto } from "@/compartilhado/controles/Texto";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { usePainelLateral } from "@/compartilhado/controles/usePainelLateral";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import { mostrarTipo, type Mostrar, type Situacao } from "@/dominio/tatica/lista";
import { nomearMostrar } from "./nomearMostrar";

type Props = {
  tipos: readonly string[];
  /** Sem nenhuma arquivada, não há o que escolher. */
  temArquivadas: boolean;
  escolhido: Mostrar;
  aoEscolher: (mostrar: Mostrar) => void;
  /** Quantas táticas a escolha mostraria. */
  contar: (mostrar: Mostrar) => number;
};

const SITUACOES: readonly Situacao[] = ["todas", "falta estudar", "estudadas"];

/** O botão ao lado da busca e o painel "Mostrar". Com filtro ligado, o botão muda de cor e diz qual é. */
export function FiltroDaLista(props: Props) {
  const { tipos, temArquivadas, escolhido, aoEscolher, contar } = props;
  const painel = usePainelLateral();
  const valores: readonly Mostrar[] = [
    ...SITUACOES,
    ...tipos.map(mostrarTipo),
    ...(temArquivadas ? (["arquivadas"] as const) : []),
  ];
  const opcao = useOpcoesPorTeclado({ valores, escolhido, aoEscolher });
  const ligado = escolhido !== "todas";

  const linha = (mostrar: Mostrar) => (
    <Linha
      key={mostrar}
      {...opcao(valores.indexOf(mostrar))}
      nome={nomearMostrar(mostrar)}
      quantas={contar(mostrar)}
      marcada={mostrar === escolhido}
    />
  );

  return (
    <>
      <Pressable
        role="button"
        aria-label={ligado ? `Filtrar. Mostrando ${nomearMostrar(escolhido)}` : "Filtrar"}
        aria-expanded={painel.aberto}
        onPress={painel.abrir}
        style={[estilos.botao, ligado && estilos.ligado]}
      >
        <Icone nome="filtro" cor={ligado ? cores.cartao : cores.azul} />
      </Pressable>
      <PainelLateral titulo="Mostrar" painel={painel}>
        {/* Um grupo só: a escolha é uma no painel inteiro. */}
        <View role="radiogroup" aria-label="Mostrar" style={estilos.escolhas}>
          <View style={estilos.linhas}>{SITUACOES.map(linha)}</View>
          {tipos.length > 0 && (
            <View style={estilos.tipos}>
              <Texto tamanho={14} peso={700} cor={cores.suave}>
                Tipo
              </Texto>
              <View style={estilos.linhas}>{tipos.map(mostrarTipo).map(linha)}</View>
            </View>
          )}
          {temArquivadas && <View style={estilos.arquivadas}>{linha("arquivadas")}</View>}
        </View>
      </PainelLateral>
    </>
  );
}

type LinhaProps = ReturnType<ReturnType<typeof useOpcoesPorTeclado>> & {
  nome: string;
  quantas: number;
  marcada: boolean;
};

function Linha({ nome, quantas, marcada, ...opcao }: LinhaProps) {
  return (
    <Pressable
      {...opcao}
      role="radio"
      aria-checked={marcada}
      aria-label={`${nome}, ${quantas} ${quantas === 1 ? "tática" : "táticas"}`}
      style={[estilos.linha, marcada && estilos.marcada]}
    >
      <Texto tamanho={16} peso={marcada ? 700 : 500} cor={marcada ? cores.cartao : cores.tinta}>
        {nome}
      </Texto>
      <Texto tamanho={14} peso={600} cor={marcada ? cores.cartao : cores.suave}>
        {quantas}
      </Texto>
    </Pressable>
  );
}

type EtiquetaProps = { mostrar: Mostrar; aoTirar: () => void };

/** O que a lista está mostrando, embaixo da busca. Tocar volta a todas. */
export function EtiquetaDoFiltro({ mostrar, aoTirar }: EtiquetaProps) {
  const nome = nomearMostrar(mostrar);
  return (
    <Pressable
      role="button"
      aria-label={`Mostrando ${nome}. Mostrar todas`}
      onPress={aoTirar}
      style={estilos.etiqueta}
    >
      <Texto peso={700} cor={cores.azul} numberOfLines={1} style={estilos.nomeDaEtiqueta}>
        {nome}
      </Texto>
      <Icone nome="errado" cor={cores.azul} tamanho={20} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  botao: {
    width: 48,
    height: 48,
    borderRadius: raios.campo,
    borderWidth: 1.5,
    borderColor: cores.contorno,
    backgroundColor: cores.cartao,
    alignItems: "center",
    justifyContent: "center",
  },
  ligado: { borderColor: cores.azul, backgroundColor: cores.azul },
  escolhas: { flexGrow: 1, gap: 16 },
  tipos: { gap: 8 },
  linhas: { gap: 4 },
  arquivadas: {
    marginTop: "auto",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: cores.linha,
  },
  linha: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  marcada: { backgroundColor: cores.tinta },
  etiqueta: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    minHeight: alturas.toque,
    paddingLeft: 16,
    paddingRight: 10,
    borderRadius: raios.chip,
    backgroundColor: cores.azulClaro,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  nomeDaEtiqueta: { flexShrink: 1 },
});
