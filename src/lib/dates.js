/**
 * Utilitários de data usando SEMPRE o horário local (nunca UTC toISOString()).
 * Corrige o bug onde às 22h30 no Brasil (UTC-3) o sistema já enxergava o dia seguinte.
 */
export function toLocalISODate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayLocalISO() {
  return toLocalISODate(new Date());
}

/**
 * Valida se uma string YYYY-MM-DD representa uma data real no calendário
 * (rejeita 2026-02-31, 2026-04-31, etc.).
 */
export function isValidRealDate(iso) {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function parseLocalDate(iso) {
  if (!isValidRealDate(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function daysBetweenInclusive(startISO, endISO) {
  const a = parseLocalDate(startISO);
  const b = parseLocalDate(endISO);
  if (!a || !b || b < a) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

export function isDateInRange(targetISO, startISO, endISO) {
  return targetISO >= startISO && targetISO <= endISO;
}

/**
 * Retorna as 7 datas ISO (segunda a domingo) da semana que contém referenceISO.
 */
export function getWeekDates(referenceISO = todayLocalISO()) {
  const ref = parseLocalDate(referenceISO) || new Date();
  const day = ref.getDay(); // 0=dom, 1=seg...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + diffToMonday);
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return toLocalISODate(dt);
  });
}
