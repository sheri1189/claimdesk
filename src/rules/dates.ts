// Pure date helpers. All dates are ISO "YYYY-MM-DD" strings handled in UTC,
// so results never shift because of the phone's time zone.

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidISODate(value: string | null | undefined): value is string {
  if (!value || !ISO_RE.test(value)) return false;
  const d = parseISO(value);
  return toISO(d) === value;
}

export function parseISO(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISO(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function todayISO(now: Date = new Date()): string {
  return toISO(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toISO(d);
}

/** Adds calendar months. If the target month is shorter, clamps to its last day (31 Jan + 1m = 28/29 Feb). */
export function addMonths(iso: string, months: number): string {
  const d = parseISO(iso);
  const day = d.getUTCDate();
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return toISO(target);
}

export function addYears(iso: string, years: number): string {
  return addMonths(iso, years * 12);
}

/** Adds days, skipping Sundays (used for CMR Art. 30 non-apparent damage notice). */
export function addDaysExcludingSundays(iso: string, days: number): string {
  let current = iso;
  let counted = 0;
  while (counted < days) {
    current = addDays(current, 1);
    if (parseISO(current).getUTCDay() !== 0) counted += 1;
  }
  return current;
}

/** Whole days from `from` to `to` (negative if `to` is in the past). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseISO(to).getTime() - parseISO(from).getTime()) / 86_400_000);
}

export function formatDate(iso: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = parseISO(iso);
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
