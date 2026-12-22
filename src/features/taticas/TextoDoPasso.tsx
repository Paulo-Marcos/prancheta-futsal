import { ScrollView, StyleSheet, View } from "react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";

/**
 * Lugar do que se lê no painel, com altura para o maior caso comum: título e três linhas. É o mesmo
 * em todo passo, na pergunta e na resposta, para a quadra não pular quando o texto muda.
 */
export const LUGAR_DO_TEXTO = 95;

/** Acima disto o texto não cabe em três linhas no celular estreito: a letra diminui. */
const TEXTO_COMPRIDO = 90;

/** O texto do técnico. Pode ser longo: aí só ele rola, e os botões ficam onde estão. */
export function TextoDoPasso({ children }: { children: string }) {
  const comprido = children.length > TEXTO_COMPRIDO;
  return (
    <ScrollView key={children} nestedScrollEnabled bounces={false} style={estilos.rolagem}>
      <Texto tamanho={comprido ? 15 : 17} peso={600} style={!comprido && estilos.texto}>
        {children}
      </Texto>
    </ScrollView>
  );
}

type Props = {
  titulo: string;
  /** O que a pessoa faz neste passo. */
  acao?: string | null;
  texto: string;
};

/** A dica da etapa: onde estou, o que eu faço e o que acontece. */
export function DicaDaEtapa({ titulo, acao, texto }: Props) {
  return (
    <View aria-live="polite" testID="lugar-do-texto" style={estilos.dica}>
      <View style={estilos.titulo}>
        <Texto tamanho={14} peso={700} cor={cores.suave}>
          {titulo}
        </Texto>
        {acao && (
          <View style={estilos.acao}>
            <View style={estilos.ponto} />
            <Texto tamanho={14} peso={700} numberOfLines={1} style={estilos.nomeDaAcao}>
              {acao}
            </Texto>
          </View>
        )}
      </View>
      <TextoDoPasso>{texto}</TextoDoPasso>
    </View>
  );
}

const estilos = StyleSheet.create({
  rolagem: { flexGrow: 0, flexShrink: 1 },
  texto: { lineHeight: 23 },
  // Não segura o toque: ele é das barras de passo, cujo alvo desce até aqui.
  dica: { flex: 1, height: LUGAR_DO_TEXTO, gap: 2, pointerEvents: "box-none" },
  // "Você toca no espaço e corre" não cabe ao lado do passo em celular estreito: desce uma linha.
  titulo: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 10,
    pointerEvents: "none",
  },
  acao: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  ponto: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: cores.tinta,
    backgroundColor: cores.voce,
  },
  nomeDaAcao: { flexShrink: 1 },
});
