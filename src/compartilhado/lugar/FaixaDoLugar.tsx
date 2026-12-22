import { StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { podeEditar } from "./lugar";

/** Quando a leitura de agora não deu certo, e o que se vê é a última. */
export const precisaDeFaixa = (lugar: Lugar | null): lugar is Lugar =>
  Boolean(lugar?.equipe) && lugar!.falha !== null && !lugar!.semCopia;

export function FaixaDoLugar({ lugar }: { lugar: Lugar }) {
  const semSinal = lugar.falha === "sem_internet";
  const muda = podeEditar(lugar);
  return (
    <View role="status" style={estilos.faixa}>
      <Icone nome={semSinal ? "semSinal" : "alerta"} cor={cores.suave} tamanho={20} />
      <Texto tamanho={14} peso={600} style={estilos.texto}>
        {!semSinal
          ? "Não deu para atualizar. O que você vê pode ter mudado."
          : muda
            ? "Sem internet. Dá para ver e treinar; mudar, só com sinal."
            : "Sem internet. Dá para ver e treinar."}
      </Texto>
    </View>
  );
}

type Props = { lugar: Lugar; aoTentar: () => void };

/** O que a pessoa pediu não está na última leitura da equipe, e agora não deu para ler de novo. */
export function SemCopia({ lugar, aoTentar }: Props) {
  const semSinal = lugar.falha === "sem_internet";
  return (
    <Aviso
      icone={semSinal ? "semSinal" : "alerta"}
      titulo={semSinal ? "Sem internet" : "A equipe não abriu"}
      texto={
        semSinal
          ? lugar.semCopia
            ? "Na primeira vez a equipe precisa de sinal. Depois, ela abre sem internet."
            : "Isto ainda não está neste celular. Confira o sinal e tente de novo."
          : "O problema é nosso, não seu. Tente de novo daqui a pouco."
      }
      acao={{ nome: "Tentar de novo", aoTocar: aoTentar }}
    />
  );
}

const estilos = StyleSheet.create({
  faixa: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: cores.cartao,
  },
  texto: { flex: 1 },
});
