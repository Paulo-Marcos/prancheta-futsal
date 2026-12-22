import type { Envio, Levavel } from "@/dominio/equipe/levar";
import { enumerar } from "@/dominio/equipe/equipe";
import type { NaoSubiu } from "@/infraestrutura/equipe/recusa";

const contar = (quantos: number, um: string, varios = `${um}s`) =>
  `${quantos} ${quantos === 1 ? um : varios}`;

/** "2 táticas e 1 treino". */
export function contarEnvios(envios: readonly Pick<Envio, "tipo">[]): string {
  const taticas = envios.filter(({ tipo }) => tipo === "tatica").length;
  const treinos = envios.length - taticas;
  return enumerar([
    ...(taticas > 0 ? [contar(taticas, "tática")] : []),
    ...(treinos > 0 ? [contar(treinos, "treino")] : []),
  ]);
}

/** O que ele é e, se a equipe já teve algo com ele, o que levar faz. */
export function descreverLevavel(item: Levavel): string {
  const oQue =
    item.tipo === "tatica"
      ? `Tática, ${contar(item.variantes, "variante")}`
      : item.leva > 0
        ? `Treino, leva junto ${contar(item.leva, "tática")}`
        : "Treino";
  if (item.aviso === "apagada") return `${oQue}. A equipe já apagou.`;
  if (item.aviso === "outra versão") return `${oQue}. A equipe tem outra versão; vai como nova.`;
  return oQue;
}

const juntar = (envios: readonly Envio[]) => enumerar(envios.map(({ nome }) => nome));

/** O que chegou à equipe, o que não, e por quê. */
export function contarOQueFaltou(
  eram: readonly Envio[],
  faltaram: readonly Envio[],
  falha: NaoSubiu["motivo"],
): string {
  const foram = eram.filter((envio) => !faltaram.includes(envio));
  const chegaram =
    foram.length === 0
      ? ""
      : `${juntar(foram)} já ${foram.length === 1 ? "está" : "estão"} na equipe. `;
  return `${chegaram}${juntar(faltaram)} não ${faltaram.length === 1 ? "foi" : "foram"}, ${POR_QUE[falha] ?? "por um problema nosso"}.`;
}

/** "Enviar a que faltou", "Enviar os que faltaram". */
export function pedirOResto(faltaram: readonly Envio[]): string {
  const artigo = faltaram.every(({ tipo }) => tipo === "tatica") ? "a" : "o";
  return faltaram.length === 1 ? `Enviar ${artigo} que faltou` : `Enviar ${artigo}s que faltaram`;
}

const POR_QUE: Partial<Record<NaoSubiu["motivo"], string>> = {
  sem_internet: "porque a internet caiu",
  sem_permissao: "porque você não pode mais mudar a equipe",
  limite_atingido: "porque a equipe chegou ao máximo: 500 táticas e 2.000 treinos",
  entre_de_novo: "porque sua entrada não vale mais",
  mudou_no_servidor: "porque a equipe mudou nesse meio-tempo",
};
