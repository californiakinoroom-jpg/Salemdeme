/** Форматирование сумм. Везде целые тенге. */
export function formatMoney(amount: number): string {
  return `${amount.toLocaleString("ru-RU")} ₸`;
}

/** Сумма со знаком — для журнала операций. */
export function formatSigned(amount: number): string {
  const sign = amount > 0 ? "+" : amount < 0 ? "−" : "";
  return `${sign}${Math.abs(amount).toLocaleString("ru-RU")} ₸`;
}

export function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

/**
 * Разбирает введённую админом сумму: "10 000", "10000", "10 000,50" → 10000.
 * Возвращает null, если это не положительное целое число тенге.
 */
export function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[\s _]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Math.round(Number(cleaned));
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}
