/**
 * Retorna o intervalo (início e fim) do mês atual em ISO-8601 UTC,
 * pronto para usar em GET /finance/summary?start=&end=.
 */
export function getCurrentMonthRange() {
  const now = new Date();
  return getMonthRange(now);
}
 
/**
 * Retorna o intervalo (início e fim) do mês de uma data qualquer, em ISO-8601 UTC.
 * @param {Date} date
 */

export function getMonthRange(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth();

  return {
    start: new Date(year, month, 1, 0, 0, 0).toISOString(),
    end: new Date(year, month + 1, 0, 23, 59, 59).toISOString(),
  };
}
 
/**
 * Formata um valor numérico como moeda BRL.
 */
export function formatCurrency(value) {
  const num = Number(value ?? 0);
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
 
/**
 * Formata um datetime ISO como horário local (HH:mm).
 */
export function formatTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}
 
/**
 * Converte um objeto Date para uma chave "YYYY-MM-DD" (fuso local),
 * no formato que o react-native-calendars usa.
 */
export function dateToKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
 
/**
 * Converte uma string ISO (ex: startAt de um agendamento) para "YYYY-MM-DD" local.
 */
export function toDateKey(isoString) {
  return dateToKey(new Date(isoString));
}
 
/**
 * Chave "YYYY-MM-DD" de hoje, no fuso local.
 */
export function todayDateKey() {
  return dateToKey(new Date());
}
 
/**
 * Combina uma chave de data ("YYYY-MM-DD") com um objeto Date que carrega
 * apenas o horário (horas/minutos), retornando um novo Date completo.
 * Use `.toISOString()` no resultado para mandar pro backend.
 */
export function combineDateAndTime(dateKey, timeDate) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day, timeDate.getHours(), timeDate.getMinutes(), 0);
}

/**
 * Retorna o intervalo da semana atual (segunda 00:00 até domingo 23:59:59),
 * em ISO-8601 UTC, pronto para GET /appointments?start=&end=.
 */
export function getCurrentWeekRange() {
  const now = new Date();
  // getDay(): 0 = domingo, 1 = segunda ... 6 = sábado
  const diffToMonday = now.getDay() === 0 ? -6 : 1 - now.getDay();

  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday, 0, 0, 0);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 23, 59, 59);

  return { start: start.toISOString(), end: end.toISOString() };
}

/**
 * Formata um datetime ISO como dia da semana + data curta (ex: "qua, 07/10").
 */
export function formatWeekdayDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  return date.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
}
 
export function getCurrentDayRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  return { start: start.toISOString(), end: end.toISOString() };
}