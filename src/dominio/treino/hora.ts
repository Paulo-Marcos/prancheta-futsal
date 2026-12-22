/** Hora do relógio na parede do ginásio, como "20:00". Sem fuso. */
export type Hora = string;

const NO_DIA = 24 * 60;

export function ehHora(valor: unknown): valor is Hora {
  return typeof valor === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor);
}

export function montarHora(horas: number, minutos: number): Hora {
  return [horas, minutos].map((parte) => String(parte).padStart(2, "0")).join(":");
}

export function partesDaHora(hora: Hora): { horas: number; minutos: number } {
  const [horas, minutos] = hora.split(":").map(Number);
  return { horas: horas!, minutos: minutos! };
}

/**
 * Minutos entre as duas horas. Fim antes do começo é do dia seguinte: 23h às 0h30 dá 90. É a conta do
 * relógio na parede: na noite em que o horário de verão muda, ela continua valendo.
 */
export function minutosEntre(comeca: Hora, termina: Hora): number {
  return (emMinutos(termina) - emMinutos(comeca) + NO_DIA) % NO_DIA;
}

/** Depois da meia-noite recomeça do zero. */
export function somarMinutosAHora(hora: Hora, quantos: number): Hora {
  const total = (((emMinutos(hora) + quantos) % NO_DIA) + NO_DIA) % NO_DIA;
  return montarHora(Math.floor(total / 60), total % 60);
}

/** "20h" ou "21h30", como se fala. */
export function nomearHora(hora: Hora): string {
  const { horas, minutos } = partesDaHora(hora);
  return minutos === 0 ? `${horas}h` : `${horas}h${String(minutos).padStart(2, "0")}`;
}

function emMinutos(hora: Hora): number {
  const { horas, minutos } = partesDaHora(hora);
  return horas * 60 + minutos;
}
