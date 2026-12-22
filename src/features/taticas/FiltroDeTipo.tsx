import { Pressable, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { PainelLateral } from "@/compartilhado/controles/PainelLateral";
import { Texto } from "@/compartilhado/controles/Texto";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { usePainelLateral } from "@/compartilhado/controles/usePainelLateral";
import { cores, raios } from "@/compartilhado/tema/tema";

type Props = {
  tipos: readonly string[];
  /** Nulo mostra todas. */
  escolhido: string | null;
  aoEscolher: (tipo: string | null) => void;
  /** Quantas táticas a escolha mostraria. */
  contar: (tipo: string | null) => number;
};

/** O botão ao lado da busca e o painel "Mostrar". Com filtro ligado, o botão muda e diz qual é. */
export function FiltroDeTipo({ tipos, escolhido, aoEscolher, contar }: Props) {
  const painel = usePainelLateral();
  const valores = [null, ...tipos];
  const opcao = useOpcoesPorTeclado({ valores, escolhido, aoEscolher });
  const ligado = escolhido !== null;
  return (
    <>
      <Pressable
        role="button"
        aria-label={ligado ? `Filtrar por tipo. Mostrando ${escolhido}` : "Filtrar por tipo"}
        aria-expanded={painel.aberto}
        onPress={painel.abrir}
        style={[estilos.botao, ligado && estilos.ligado]}
      >
        <Icone nome="filtro" cor={ligado ? cores.cartao : cores.azul} />
      </Pressable>
      <PainelLateral titulo="Mostrar" painel={painel}>
        <View role="radiogroup" aria-label="Tipo de tática" style={estilos.tipos}>
          {valores.map((tipo, i) => {
            const marcado = tipo === escolhido;
            const nome = tipo ?? "Todas";
            const quantas = contar(tipo);
            const cor = marcado ? cores.cartao : cores.tinta;
            return (
              <Pressable
                key={nome}
                {...opcao(i)}
                role="radio"
                aria-checked={marcado}
                aria-label={`${nome}, ${quantas} ${quantas === 1 ? "tática" : "táticas"}`}
                style={[estilos.tipo, marcado && estilos.marcado]}
              >
                <Texto tamanho={16} peso={600} cor={cor}>
                  {nome}
                </Texto>
                <Texto peso={600} cor={marcado ? cores.cartao : cores.suave}>
                  {quantas}
                </Texto>
              </Pressable>
            );
          })}
        </View>
      </PainelLateral>
    </>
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
  tipos: { gap: 4 },
  tipo: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  marcado: { backgroundColor: cores.tinta },
});
