import { useEffect, useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores } from "@/compartilhado/tema/tema";

type Props = {
  total: number;
  passo: number;
  aoIrPara: (passo: number) => void;
  podeDesfazer: boolean;
  aoDesfazer: () => void;
  aoAbrirOpcoes: () => void;
};

/** Início e um número por passo. Quando não cabem, a fila rola e o passo aberto fica à vista. */
export function FilaDePassos(props: Props) {
  const { total, passo, aoIrPara, podeDesfazer, aoDesfazer, aoAbrirOpcoes } = props;
  const fila = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    fila.current?.scrollTo({ x: Math.max(0, passo - 2) * LARGURA_DO_PASSO, animated: false });
  }, [passo, total]);

  return (
    <View style={estilos.linha}>
      <ScrollView
        ref={fila}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={estilos.rolagem}
        contentContainerStyle={estilos.fila}
      >
        <Passo nome="Início" rotulo="Posição inicial" aberto={passo === 0} ao={() => aoIrPara(0)} />
        {Array.from({ length: total }, (_, i) => i + 1).map((numero) => (
          <Passo
            key={numero}
            nome={String(numero)}
            rotulo={`Passo ${numero}`}
            aberto={numero === passo}
            ao={() => aoIrPara(numero)}
          />
        ))}
      </ScrollView>
      <View style={estilos.acoes}>
        <Acao icone="desfazer" rotulo="Desfazer" desativada={!podeDesfazer} aoTocar={aoDesfazer} />
        <Acao icone="pontos" rotulo="Mais opções do passo" aoTocar={aoAbrirOpcoes} />
      </View>
    </View>
  );
}

type PassoProps = {
  nome: string;
  rotulo: string;
  aberto: boolean;
  /** Sem isto só mostra: é o tutorial, em que há um passo só e nada para onde ir. */
  ao?: () => void;
};

export function Passo({ nome, rotulo, aberto, ao }: PassoProps) {
  return (
    <Pressable
      role="button"
      aria-label={aberto ? `${rotulo}, aberto` : rotulo}
      disabled={!ao}
      onPress={ao}
      style={[estilos.passo, nome === "Início" && estilos.inicio, aberto && estilos.aberto]}
    >
      <Texto peso={700} cor={aberto ? cores.cartao : cores.tinta}>
        {nome}
      </Texto>
    </Pressable>
  );
}

type AcaoProps = {
  icone: NomeDeIcone;
  rotulo: string;
  desativada?: boolean;
  aoTocar: () => void;
};

function Acao({ icone, rotulo, desativada = false, aoTocar }: AcaoProps) {
  return (
    <Pressable
      role="button"
      aria-label={rotulo}
      disabled={desativada}
      onPress={aoTocar}
      style={estilos.acao}
    >
      <Icone nome={icone} tamanho={22} cor={desativada ? cores.apagado : cores.azul} />
    </Pressable>
  );
}

const VAO = 8;
const LARGURA_DO_PASSO = alturas.toque + VAO;
/** Dá lugar ao anel de foco, que a rolagem cortaria. */
const FOLGA = 6;

const estilos = StyleSheet.create({
  linha: { flexDirection: "row", alignItems: "center" },
  rolagem: { flex: 1, margin: -FOLGA },
  fila: { gap: VAO, padding: FOLGA },
  passo: {
    minWidth: alturas.toque,
    height: alturas.toque,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: cores.linha,
    backgroundColor: cores.cartao,
    alignItems: "center",
    justifyContent: "center",
  },
  inicio: { paddingHorizontal: 12 },
  aberto: { backgroundColor: cores.tinta, borderColor: cores.tinta },
  acoes: { flexDirection: "row", marginLeft: VAO },
  acao: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
