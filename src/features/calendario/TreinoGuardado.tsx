import type { ReactNode } from "react";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Carregando } from "@/compartilhado/controles/Carregando";
import type { Aberto } from "@/compartilhado/lugar/abrirNoLugar";
import { pacote } from "@/compartilhado/lugar/pacote";
import { SemCopia } from "@/compartilhado/lugar/pecas";
import type { Treino } from "@/dominio/treino/treino";
import type { TreinosGuardados } from "@/infraestrutura/aparelho/treinos";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { EsteNaoAbriu, NadaAbriu } from "./AvisoDeLeitura";
import { Quadro } from "./Quadro";
import type { Leitura } from "./useTreinosGuardados";

type Props = {
  id: string;
  leitura: Leitura;
  /** Nulo para quem não tem equipe. */
  lugar?: Lugar | null;
  /** Só quem edita o que há neste lugar entra. */
  emEdicao?: boolean;
  aoTentar: () => unknown;
  children: (treino: Treino, aberto: Aberto<Treino> & { todos: readonly Treino[] }) => ReactNode;
};

export const VOLTA_AOS_TREINOS = { para: "/treinos", nome: "Voltar para Treinos" } as const;

/** Entrega um treino guardado, ou diz por que ele não abriu. */
export function TreinoGuardado(props: Props) {
  const { id, leitura, lugar = null, emEdicao = false, aoTentar, children } = props;
  if (typeof leitura === "object") {
    const guardado = leitura.bons.find((este) => este.id === id);
    const abrir = (treino: Treino, aberto: Aberto<Treino>) =>
      children(treino, { ...aberto, todos: leitura.bons });
    const aberto = lugar
      ? pacote().abrirNoLugar({
          lugar,
          tipo: "treino",
          id,
          guardado,
          emEdicao,
          abrir,
          emoldurar,
          aoDescartar: aoTentar,
        })
      : guardado && abrir(guardado, { novo: false });
    if (aberto) return aberto;
  }
  return emoldurar(
    leitura === "lendo" ? (
      <Carregando texto="Abrindo o treino…" />
    ) : typeof leitura === "string" ? (
      <NadaAbriu motivo={leitura} aoTentar={aoTentar} />
    ) : lugar?.falha ? (
      <SemCopia lugar={lugar} aoTentar={aoTentar} />
    ) : (
      <PorQueNaoAbriu id={id} guardados={leitura} naEquipe={Boolean(lugar?.equipe)} />
    ),
  );
}

const emoldurar = (recado: ReactNode) => (
  <Quadro titulo="Treino" volta={VOLTA_AOS_TREINOS}>
    <View style={estilos.recado}>{recado}</View>
  </Quadro>
);

type PorQueProps = { id: string; guardados: TreinosGuardados; naEquipe: boolean };

function PorQueNaoAbriu({ id, guardados, naEquipe }: PorQueProps) {
  const futuro = guardados.futuros.includes(id);
  if (futuro || guardados.danificados.includes(id)) {
    return <EsteNaoAbriu futuro={futuro} naEquipe={naEquipe} />;
  }
  return (
    <Aviso
      icone="calendario"
      titulo="Este treino não está aqui"
      texto={
        naEquipe
          ? "Ele pode ser de outra equipe, ou só do celular em que foi marcado."
          : "Os treinos ficam guardados no aparelho em que foram marcados."
      }
      acao={{ nome: "Ver os treinos", aoTocar: () => router.dismissTo("/treinos") }}
    />
  );
}

const estilos = StyleSheet.create({ recado: { padding: 20 } });
