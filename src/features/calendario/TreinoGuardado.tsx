import type { ReactNode } from "react";
import { Redirect, router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import { RetomarRascunho, SemCopia } from "@/compartilhado/lugar/pecas";
import type { Treino } from "@/dominio/treino/treino";
import type { TreinosGuardados } from "@/infraestrutura/aparelho/treinos";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { EsteNaoAbriu, NadaAbriu } from "./AvisoDeLeitura";
import { Quadro } from "./Quadro";
import type { Leitura } from "./useTreinosGuardados";

type Aberto = {
  todos: readonly Treino[];
  /** O que a pessoa já tinha mudado nele, e a equipe ainda não viu. */
  rascunho?: Treino;
  /** Só existe como rascunho. */
  novo: boolean;
};

type Props = {
  id: string;
  leitura: Leitura;
  /** Nulo para quem não tem equipe. */
  lugar?: Lugar | null;
  /** Só quem edita o que há neste lugar entra. */
  emEdicao?: boolean;
  aoTentar: () => unknown;
  children: (treino: Treino, aberto: Aberto) => ReactNode;
};

export const VOLTA_AOS_TREINOS = { para: "/treinos", nome: "Voltar para Treinos" } as const;

/** Entrega um treino guardado, ou diz por que ele não abriu. */
export function TreinoGuardado(props: Props) {
  const { id, leitura, lugar = null, emEdicao = false, aoTentar, children } = props;
  if (typeof leitura === "object") {
    if (emEdicao && !podeEditar(lugar)) return <Redirect href={`/treinos/${id}`} />;
    const guardado = leitura.bons.find((este) => este.id === id);
    const rascunho = acharRascunho(lugar, id);
    const novo = guardado === undefined;
    // Ainda não há o que ver na equipe: volta para onde ele estava sendo feito.
    if (novo && rascunho && !emEdicao && podeEditar(lugar)) {
      return <Redirect href={`/treinos/${id}/editar`} />;
    }
    const treino = guardado ?? (emEdicao ? rascunho : undefined);
    if (treino) {
      const aberto = children(treino, { todos: leitura.bons, rascunho, novo });
      if (!lugar || !emEdicao || !rascunho || novo) return aberto;
      return (
        <RetomarRascunho lugar={lugar} id={id} emoldurar={emoldurar} aoDescartar={aoTentar}>
          {aberto}
        </RetomarRascunho>
      );
    }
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

function acharRascunho(lugar: Lugar | null, id: string): Treino | undefined {
  const rascunho = lugar?.rascunhos.find(({ registro }) => registro.id === id);
  return rascunho?.tipo === "treino" ? rascunho.registro : undefined;
}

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
