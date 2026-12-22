import {
  diasEntre,
  maiuscula,
  mesDe,
  nomearData,
  nomearDiaDaSemana,
  somarDias,
  type Dia,
} from "./dia";
import { nomearHora, type Hora } from "./hora";
import { terminaNoDiaSeguinte, type Treino } from "./treino";

/** O que marca o relógio do ginásio. Entra sempre de fora: o domínio não olha a hora. */
export type Agora = { dia: Dia; hora: Hora };

/** Do que começa antes para o que começa depois. */
export function ordenarTreinos(treinos: readonly Treino[]): Treino[] {
  return [...treinos].sort((a, b) =>
    momento(a.dia, a.comeca).localeCompare(momento(b.dia, b.comeca)),
  );
}

/** Os que ainda não terminaram, com os cancelados: quem ia precisa saber que não tem mais. */
export function acharProximos(treinos: readonly Treino[], agora: Agora): Treino[] {
  return ordenarTreinos(treinos).filter((treino) => !jaTerminou(treino, agora));
}

export function acharDoDia(treinos: readonly Treino[], dia: Dia): Treino[] {
  return ordenarTreinos(treinos).filter((treino) => treino.dia === dia);
}

export function jaTerminou(treino: Treino, agora: Agora): boolean {
  const ultimoDia = terminaNoDiaSeguinte(treino) ? somarDias(treino.dia, 1) : treino.dia;
  return momento(ultimoDia, treino.termina) <= momento(agora.dia, agora.hora);
}

/** "Amanhã, 20h". Perto, basta o dia da semana; longe, ele não diz de qual semana é. */
export function dizerQuando(treino: Treino, agora: Agora): string {
  const { dia, comeca, termina } = treino;
  const comecou = momento(dia, comeca) <= momento(agora.dia, agora.hora);
  if (comecou && !jaTerminou(treino, agora) && !treino.cancelado) {
    return `Agora, até ${nomearHora(termina)}`;
  }
  return `${dizerDia(dia, agora.dia)}, ${nomearHora(comeca)}`;
}

function dizerDia(dia: Dia, hoje: Dia): string {
  const faltam = diasEntre(hoje, dia);
  if (faltam === 0) return "Hoje";
  if (faltam === 1) return "Amanhã";
  const perto = faltam > 0 && (faltam < 7 || mesDe(dia) === mesDe(hoje));
  return perto ? maiuscula(nomearDiaDaSemana(dia)) : nomearData(dia, hoje);
}

/** Texto que ordena no tempo. */
const momento = (dia: Dia, hora: Hora): string => `${dia} ${hora}`;
