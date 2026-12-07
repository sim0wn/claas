const TIME_ZONE = "America/Sao_Paulo";

/** Ex.: "quarta-feira, 9 de dezembro de 2026, 18:30 (horário de Brasília)". */
export function formatMailDate(date: Date): string {
  const text = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: TIME_ZONE,
  }).format(date);
  return `${text} (horário de Brasília)`;
}

/** Tempo restante até `date`, ex.: "48 horas", "5 dias", "menos de 1 hora". */
export function formatTimeLeft(date: Date, now: Date = new Date()): string {
  const hours = Math.round((date.getTime() - now.getTime()) / 3_600_000);
  if (hours < 1) return "menos de 1 hora";
  if (hours === 1) return "1 hora";
  if (hours < 72) return `${hours} horas`;
  return `${Math.round(hours / 24)} dias`;
}
