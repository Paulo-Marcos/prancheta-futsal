import type { ReactNode } from "react";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Carregando } from "@/compartilhado/controles/Carregando";
import type { Treino } from "@/dominio/treino/treino";
import type { TreinosGuardados } from "@/infraestrutura/aparelho/treinos";
import { EsteNaoAbriu, NadaAbriu } from "./AvisoDeLeitura";
import { Quadro } from "./Quadro";
import type { Leitura } from "./useTreinosGuardados";

type Props = {
  id: string;
  leitura: Leitura;
  aoTentar: () => void;
  children: (treino: Treino, todos: readonly Treino[]) => ReactNode;
};

export const VOLTA_AOS_TREINOS = { para: "/treinos", nome: "Voltar para Treinos" } as const;

/** Entrega um treino guardado, ou diz por que ele não abriu. */
export function TreinoGuardado({ id, leitura, aoTentar, children }: Props) {
  const treino = typeof leitura === "string" ? null : leitura.bons.find((este) => este.id === id);
  if (treino && typeof leitura === "object") return children(treino, leitura.bons);
  return (
    <Quadro titulo="Treino" volta={VOLTA_AOS_TREINOS}>
      <View style={estilos.recado}>
        {leitura === "lendo" ? (
          <Carregando texto="Abrindo o treino…" />
        ) : leitura === "falhou" ? (
          <NadaAbriu aoTentar={aoTentar} />
        ) : (
          <PorQueNaoAbriu id={id} guardados={leitura} />
        )}
      </View>
    </Quadro>
  );
}

function PorQueNaoAbriu({ id, guardados }: { id: string; guardados: TreinosGuardados }) {
  const futuro = guardados.futuros.includes(id);
  if (futuro || guardados.danificados.includes(id)) return <EsteNaoAbriu futuro={futuro} />;
  return (
    <Aviso
      icone="calendario"
      titulo="Este treino não está aqui"
      texto="Os treinos ficam guardados no aparelho em que foram marcados."
      acao={{ nome: "Ver os treinos", aoTocar: () => router.dismissTo("/treinos") }}
    />
  );
}

const estilos = StyleSheet.create({ recado: { padding: 20 } });
