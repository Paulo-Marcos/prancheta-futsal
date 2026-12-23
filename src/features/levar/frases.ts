import type { Envio, Levavel } from "@/dominio/equipe/levar";
import { enumerar } from "@/dominio/equipe/nomes";
import { LIMITES } from "@/dominio/tatica/limites";
import type { Faltou } from "@/infraestrutura/equipe/levar";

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
export function contarOQueFaltou(eram: readonly Envio[], faltaram: readonly Faltou[]): string {
  const faltam = new Set(faltaram.map(({ de }) => de));
  const foram = eram.filter(({ de }) => !faltam.has(de));
  const frases = foram.length > 0 ? [`${dizer(foram, "já está", "já estão")} na equipe.`] : [];
  for (const porQue of new Set(faltaram.map((este) => este.porQue))) {
    const destes = faltaram.filter((este) => este.porQue === porQue);
    frases.push(
      porQue === "nome_comprido"
        ? `${destes.length === 1 ? "O nome de" : "Os nomes de"} ${enumerar(destes.map(citar))} ${destes.length === 1 ? "passa" : "passam"} de ${LIMITES.nome} letras. Encurte e tente de novo.`
        : `${dizer(destes, "não foi", "não foram")}, ${POR_QUE[porQue] ?? "por um problema nosso"}.`,
    );
  }
  return frases.join(" ");
}

/** O nome que não cabe na equipe também não cabe numa frase: vai o começo, até a última palavra inteira. */
function citar({ nome }: Envio): string {
  const comeco = [...nome].slice(0, NA_FRASE).join("");
  return `“${(comeco.replace(/\s+\S*$/, "") || comeco).trim()}…”`;
}
const NA_FRASE = 36;

const dizer = (envios: readonly Envio[], um: string, varios: string) =>
  `${juntar(envios)} ${envios.length === 1 ? um : varios}`;

/** Quem encurta o nome é a pessoa, e o treino que cita essa tática espera por ela. */
export const adiantaTentar = (faltaram: readonly Faltou[]): boolean =>
  faltaram.some(({ porQue }) => porQue !== "nome_comprido" && porQue !== "falta_tatica");

/** "Enviar a que faltou", "Enviar os que faltaram". */
export function pedirOResto(faltaram: readonly Envio[]): string {
  const artigo = faltaram.every(({ tipo }) => tipo === "tatica") ? "a" : "o";
  return faltaram.length === 1 ? `Enviar ${artigo} que faltou` : `Enviar ${artigo}s que faltaram`;
}

const POR_QUE: Partial<Record<Faltou["porQue"], string>> = {
  falta_tatica: "porque leva tática que não foi",
  documento_invalido: "porque a equipe não aceitou",
  app_mudou: "porque faltou baixar uma parte do app",
  outra_conta: "porque outra pessoa entrou neste celular",
  sem_internet: "porque a internet caiu",
  sem_permissao: "porque você não pode mais mudar a equipe",
  limite_atingido: "porque a equipe chegou ao máximo: 500 táticas e 2.000 treinos",
  entre_de_novo: "porque sua entrada não vale mais",
  mudou_no_servidor: "porque a equipe mudou nesse meio-tempo",
};
