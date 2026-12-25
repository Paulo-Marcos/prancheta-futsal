import { useState, type ReactElement } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useIdDeSvg } from "@/compartilhado/quadra/useIdDeSvg";
import { cores } from "@/compartilhado/tema/tema";
import { ESPACO_DA_ABA } from "./Opcoes";

/**
 * Lugar do que se lê no painel, com altura para o maior caso comum: título e três linhas. É o mesmo
 * em todo passo, na pergunta e na resposta, para a quadra não pular quando o texto muda.
 */
export const LUGAR_DO_TEXTO = 95;
/** O selo da resposta e o respiro, acima do texto. O título com a ação pode ser mais alto. */
const SELO_E_RESPIRO = 36;
const VAO_DO_TITULO = 2;

/** Quanto pede a etapa mais alta da variante, dadas as alturas do maior título e do maior texto. */
export function alturaDaEtapa(titulo: number, texto: number): number {
  return Math.max(SELO_E_RESPIRO, titulo + VAO_DO_TITULO) + texto;
}

export type Cabecalho = {
  titulo: string;
  /** O que a pessoa faz neste passo. */
  acao?: string | null;
};

/** Acima disto o texto não cabe em três linhas no celular estreito: a letra diminui. */
const TEXTO_COMPRIDO = 85;

function Letras({ children }: { children: string }) {
  const comprido = children.length > TEXTO_COMPRIDO;
  return (
    <Texto tamanho={comprido ? 15 : 17} peso={600} style={!comprido && estilos.texto}>
      {children}
    </Texto>
  );
}

type PropsDoMedidor = {
  textos: string[];
  cabecalhos: Cabecalho[];
  /** Sem a aba ao lado, o texto vai de ponta a ponta. */
  semAba?: boolean;
  aoMedirTexto: (altura: number) => void;
  aoMedirCabecalho: (altura: number) => void;
};

/** Invisíveis e lado a lado, os textos e os títulos da variante dão a altura do mais alto de cada. */
export function MedidorDeTextos(props: PropsDoMedidor) {
  const { textos, cabecalhos, semAba, aoMedirTexto, aoMedirCabecalho } = props;
  return (
    <>
      <LadoALado testID="medidor-de-textos" semAba={semAba} aoMedir={aoMedirTexto}>
        {textos.map((texto, i) => (
          <Letras key={i}>{texto}</Letras>
        ))}
      </LadoALado>
      <LadoALado testID="medidor-de-titulos" semAba={semAba} aoMedir={aoMedirCabecalho}>
        {cabecalhos.map((cabecalho, i) => (
          <TituloDaEtapa key={i} {...cabecalho} />
        ))}
      </LadoALado>
    </>
  );
}

type PropsDeLadoALado = {
  testID: string;
  semAba?: boolean;
  aoMedir: (altura: number) => void;
  children: ReactElement[];
};

function LadoALado({ testID, semAba = false, aoMedir, children }: PropsDeLadoALado) {
  return (
    <View
      aria-hidden
      testID={testID}
      style={[estilos.medidor, semAba && estilos.semAba]}
      onLayout={({ nativeEvent }) => aoMedir(nativeEvent.layout.height)}
    >
      {children.map((este) => (
        <View key={este.key} style={estilos.medido}>
          {este}
        </View>
      ))}
    </View>
  );
}

/** O texto do técnico. Pode ser longo: aí só ele rola, e os botões ficam onde estão. */
export function TextoDoPasso({ children }: { children: string }) {
  // Texto novo começa do alto.
  return <TextoQueRola key={children}>{children}</TextoQueRola>;
}

function TextoQueRola({ children }: { children: string }) {
  const [visivel, setVisivel] = useState(0);
  const [total, setTotal] = useState(0);
  const [rolado, setRolado] = useState(0);
  // A folga perdoa o arredondamento das medidas.
  const temMais = visivel > 0 && total - visivel - rolado > 4;
  return (
    <View style={estilos.rolagem}>
      <ScrollView
        testID="texto-do-passo"
        nestedScrollEnabled
        bounces={false}
        style={estilos.rolagem}
        scrollEventThrottle={32}
        onLayout={({ nativeEvent }) => setVisivel(nativeEvent.layout.height)}
        onContentSizeChange={(_, altura) => setTotal(altura)}
        onScroll={({ nativeEvent }) => setRolado(nativeEvent.contentOffset.y)}
      >
        <Letras>{children}</Letras>
      </ScrollView>
      {temMais && <TemMais />}
    </View>
  );
}

/** O texto se apaga na borda e a seta diz para onde ele segue. */
function TemMais() {
  const id = useIdDeSvg();
  return (
    <View aria-hidden testID="tem-mais-texto" style={estilos.temMais}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={cores.cartao} stopOpacity={0} />
            <Stop offset="0.7" stopColor={cores.cartao} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <View>
        <Icone nome="abre" tamanho={18} cor={cores.azul} espessura={3.4} />
      </View>
    </View>
  );
}

type Props = Cabecalho & {
  /** Altura do lugar todo. */
  altura: number;
  texto: string;
};

/** A dica da etapa: onde estou, o que eu faço e o que acontece. */
export function DicaDaEtapa({ altura, titulo, acao, texto }: Props) {
  return (
    <View aria-live="polite" testID="lugar-do-texto" style={[estilos.dica, { height: altura }]}>
      <TituloDaEtapa titulo={titulo} acao={acao} />
      <TextoDoPasso>{texto}</TextoDoPasso>
    </View>
  );
}

function TituloDaEtapa({ titulo, acao }: Cabecalho) {
  return (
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
  );
}

const estilos = StyleSheet.create({
  rolagem: { flexGrow: 0, flexShrink: 1 },
  texto: { lineHeight: 23 },
  // A mesma largura do lugar do texto ao lado da aba.
  medidor: {
    position: "absolute",
    left: 20,
    right: 20 + ESPACO_DA_ABA,
    flexDirection: "row",
    overflow: "hidden",
    opacity: 0,
    pointerEvents: "none",
  },
  semAba: { right: 20 },
  medido: { width: "100%", flexShrink: 0 },
  temMais: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 28,
    alignItems: "center",
    justifyContent: "flex-end",
    pointerEvents: "none",
  },
  // Não segura o toque: ele é das barras de passo, cujo alvo desce até aqui.
  dica: { flex: 1, gap: VAO_DO_TITULO, pointerEvents: "box-none" },
  // Em 360 px, "Você corre e bloqueia" cabe ao lado do passo com 9 px de sobra. "Você toca no espaço e
  // corre" não cabe, e desce uma linha.
  titulo: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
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
