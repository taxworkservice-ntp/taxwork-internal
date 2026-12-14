/**
 * One date format for the whole app: Thai month names, Buddhist era, Bangkok time.
 * Keep date-only strings (YYYY-MM-DD) on their own calendar day.
 */
const TIME_ZONE = "Asia/Bangkok";

const toDate = (value: string | Date): Date | null => {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T12:00:00+07:00` : value);

  return Number.isNaN(date.getTime()) ? null : date;
};

export function formatThaiDate(value?: string | Date | null): string {
  if (!value) return "—";
  const date = toDate(value);
  if (!date) return "—";

  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(date);
}

export function formatThaiDateTime(value?: string | Date | null): string {
  if (!value) return "—";
  const date = toDate(value);
  if (!date) return "—";

  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }).format(date);
}

export function formatThaiMonth(value?: string | Date | null): string {
  if (!value) return "—";
  const date = toDate(value);
  if (!date) return "—";

  return new Intl.DateTimeFormat("th-TH", {
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(date);
}
