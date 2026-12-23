import { Redirect } from "expo-router";
import type { ReactNode } from "react";
import { retomarTatica } from "@/dominio/equipe/documento";
import type { Tatica } from "@/dominio/tatica/tatica";
import type { Treino } from "@/dominio/treino/treino";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { podeEditar } from "./lugar";
import { RetomarRascunho } from "./RetomarRascunho";

export type Aberto<T> = {
  /** O que a pessoa já tinha mudado, e a equipe ainda não viu. */
  rascunho?: T;
  /** Só existe como rascunho. */
  novo: boolean;
};

type Pedido<T> = {
  lugar: Lugar;
  tipo: "tatica" | "treino";
  id: string;
  /** O que há neste lugar. */
  guardado: T | undefined;
  /** Só quem edita o que há aqui entra. */
  emEdicao: boolean;
  abrir: (registro: T, aberto: Aberto<T>) => ReactNode;
  /** A tela em que se pergunta pelo rascunho. */
  emoldurar: (pergunta: ReactNode) => ReactNode;
  aoDescartar: () => unknown;
};

/** Abre a tática ou o treino para quem tem equipe, com o que ela ainda não viu. Nulo se não está aqui. */
export function abrirNoLugar<T extends Tatica | Treino>(pedido: Pedido<T>): ReactNode {
  const { lugar, tipo, id, guardado, emEdicao, abrir, emoldurar, aoDescartar } = pedido;
  const daqui = tipo === "tatica" ? (`/tatica/${id}` as const) : (`/treinos/${id}` as const);
  const pode = podeEditar(lugar);
  if (emEdicao && !pode) return <Redirect href={daqui} />;
  const rascunho = acharRascunho(pedido);
  const novo = guardado === undefined;
  // Ainda não há o que ver na equipe: volta para onde estava sendo feito.
  if (novo && rascunho && !emEdicao && pode) return <Redirect href={`${daqui}/editar`} />;
  const registro = guardado ?? (emEdicao ? rascunho : undefined);
  if (!registro) return null;
  const aberto = abrir(registro, { rascunho, novo });
  if (!emEdicao || !rascunho || novo) return aberto;
  return (
    <RetomarRascunho lugar={lugar} id={id} emoldurar={emoldurar} aoDescartar={aoDescartar}>
      {aberto}
    </RetomarRascunho>
  );
}

function acharRascunho<T>({ lugar, tipo, id, guardado }: Pedido<T>): T | undefined {
  const achado = lugar.rascunhos.find((este) => este.tipo === tipo && este.registro.id === id);
  const registro =
    achado?.tipo === "tatica"
      ? retomarTatica(achado.registro, guardado as Tatica | undefined)
      : achado?.registro;
  return registro as T | undefined;
}
