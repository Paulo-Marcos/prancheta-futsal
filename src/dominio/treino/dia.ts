/**
 * Dia do calendário na parede do ginásio, como "2026-12-22". Não tem hora nem fuso: quem abre o app
 * em outra cidade vê o mesmo dia. A conta passa por UTC só porque lá todo dia tem 24 horas; o
 * horário de verão não a alcança.
 */
export type Dia = string;
/** Mês do calendário, como "2026-12". */
export type Mes = string;

const EM_MS = 86_400_000;
/** A semana começa na segunda. */
const SEMANA = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"] as const;
export const DIAS_CURTOS = SEMANA.map((nome) => nome.slice(0, 3));
const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

/** Recusa o que não existe, como 29 de fevereiro de 2027. */
export function ehDia(valor: unknown): valor is Dia {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const ms = Date.parse(valor);
  return !Number.isNaN(ms) && deMs(ms) === valor;
}

export function somarDias(dia: Dia, quantos: number): Dia {
  return deMs(emMs(dia) + quantos * EM_MS);
}

/** Quantos dias de `de` até `ate`. Negativo quando já passou. */
export function diasEntre(de: Dia, ate: Dia): number {
  return (emMs(ate) - emMs(de)) / EM_MS;
}

/** 0 é segunda, 6 é domingo. */
export function diaDaSemana(dia: Dia): number {
  return (new Date(emMs(dia)).getUTCDay() + 6) % 7;
}

export function mesDe(dia: Dia): Mes {
  return dia.slice(0, 7);
}

export function somarMeses(mes: Mes, quantos: number): Mes {
  const [ano, numero] = partes(mes);
  return mesDe(deMs(Date.UTC(ano, numero - 1 + quantos, 1)));
}

/** O mesmo dia em outro mês, ou o último quando ele não existe: 31 de janeiro vira 28 de fevereiro. */
export function mudarDeMes(dia: Dia, quantos: number): Dia {
  const mes = somarMeses(mesDe(dia), quantos);
  const numero = Math.min(partes(dia)[2], diasNoMes(mes));
  return `${mes}-${doisDigitos(numero)}`;
}

/** Linhas do calendário, de segunda a domingo. Nulo é a casa vazia antes do dia 1 e depois do último. */
export function semanasDoMes(mes: Mes): (Dia | null)[][] {
  const antes = diaDaSemana(`${mes}-01`);
  const total = diasNoMes(mes);
  return Array.from({ length: Math.ceil((antes + total) / 7) }, (_, linha) =>
    Array.from({ length: 7 }, (__, coluna) => {
      const numero = linha * 7 + coluna - antes + 1;
      return numero < 1 || numero > total ? null : `${mes}-${doisDigitos(numero)}`;
    }),
  );
}

export const numeroDoDia = (dia: Dia): number => partes(dia)[2];

/** "terça" */
export const nomearDiaDaSemana = (dia: Dia): string => SEMANA[diaDaSemana(dia)]!;

/** "22 de dezembro". Com `hoje`, um dia de outro ano diz qual: "4 de janeiro de 2027". */
export function nomearData(dia: Dia, hoje: Dia = dia): string {
  const [ano, mes, numero] = partes(dia);
  const data = `${numero === 1 ? "1º" : numero} de ${MESES[mes - 1]}`;
  return ano === partes(hoje)[0] ? data : `${data} de ${ano}`;
}

/** "Terça, 22 de dezembro", com o ano na mesma regra. */
export const nomearDia = (dia: Dia, hoje?: Dia): string =>
  `${maiuscula(nomearDiaDaSemana(dia))}, ${nomearData(dia, hoje)}`;

/** "Dezembro de 2026" */
export function nomearMes(mes: Mes): string {
  const [ano, numero] = partes(mes);
  return `${maiuscula(MESES[numero - 1]!)} de ${ano}`;
}

export const maiuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1);

function diasNoMes(mes: Mes): number {
  return diasEntre(`${mes}-01`, `${somarMeses(mes, 1)}-01`);
}

function partes(data: string): [ano: number, mes: number, dia: number] {
  const [ano, mes, dia = 1] = data.split("-").map(Number);
  return [ano!, mes!, dia];
}

const doisDigitos = (numero: number): string => String(numero).padStart(2, "0");
/** Data sem hora é lida como meia-noite em UTC. */
const emMs = (dia: Dia): number => Date.parse(dia);
const deMs = (ms: number): Dia => new Date(ms).toISOString().slice(0, 10);
