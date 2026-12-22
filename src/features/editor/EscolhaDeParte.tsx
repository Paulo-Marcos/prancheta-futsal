import { Pressable, StyleSheet, View } from "react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { QuadraVazia } from "@/compartilhado/quadra/QuadraVazia";
import { cores } from "@/compartilhado/tema/tema";
import { PARTES, type Parte } from "@/dominio/quadra/medidas";

const SOBRE: Record<Parte, { nome: string; uso: string }> = {
  ataque: { nome: "Ataque", uso: "Bola parada, rotação" },
  defesa: { nome: "Defesa", uso: "Marcação" },
  inteira: { nome: "Inteira", uso: "Saída, contra-ataque" },
};

type Props = { escolhida: Parte; aoEscolher: (parte: Parte) => void };

/** Onde a tática acontece. Fica nela para sempre: por isso se escolhe antes de desenhar. */
export function EscolhaDeParte({ escolhida, aoEscolher }: Props) {
  const opcao = useOpcoesPorTeclado({ valores: PARTES, escolhido: escolhida, aoEscolher });
  return (
    <View role="radiogroup" aria-label="Parte da quadra" style={estilos.partes}>
      {PARTES.map((parte, i) => {
        const { nome, uso } = SOBRE[parte];
        return (
          <Pressable
            key={parte}
            {...opcao(i)}
            role="radio"
            aria-checked={parte === escolhida}
            aria-label={`${nome}. ${uso}`}
            style={[estilos.cartao, parte === escolhida && estilos.marcado]}
          >
            <View style={estilos.lugar}>
              <QuadraVazia parte={parte} altura={parte === "inteira" ? LUGAR : 60} />
            </View>
            <Texto tamanho={16} peso={700}>
              {nome}
            </Texto>
            <Texto tamanho={13} cor={cores.suave} style={estilos.uso}>
              {uso}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const LUGAR = 92;

const estilos = StyleSheet.create({
  partes: { flexDirection: "row", gap: 8 },
  cartao: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: cores.linha,
    paddingHorizontal: 6,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: cores.cartao,
  },
  // A borda cresce para dentro: o cartão não muda de tamanho ao ser marcado.
  marcado: {
    borderColor: cores.azul,
    borderWidth: 2.5,
    backgroundColor: cores.azulClaro,
    paddingHorizontal: 5,
    paddingTop: 7,
    paddingBottom: 9,
  },
  lugar: { height: LUGAR, justifyContent: "center" },
  uso: { textAlign: "center", lineHeight: 17 },
});
