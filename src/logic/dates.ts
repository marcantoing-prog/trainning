const DAY = 86_400_000;

export function startOfDay(t: number | Date): Date {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Semaine commençant le lundi (usage francophone). */
export function startOfWeek(t: number | Date): Date {
  const d = startOfDay(t);
  const dow = (d.getDay() + 6) % 7; // lundi = 0
  d.setDate(d.getDate() - dow);
  return d;
}

export function startOfMonth(t: number | Date): Date {
  const d = startOfDay(t);
  d.setDate(1);
  return d;
}

export function startOfYear(t: number | Date): Date {
  const d = startOfMonth(t);
  d.setMonth(0);
  return d;
}

export function addDays(t: number | Date, n: number): Date {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d;
}

export function addMonths(t: number | Date, n: number): Date {
  const d = new Date(t);
  d.setMonth(d.getMonth() + n);
  return d;
}

export function sameDay(a: number | Date, b: number | Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

export function dayKey(t: number | Date): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export type Period = '1m' | '3m' | '6m' | '1y' | 'all';

export const PERIOD_LABELS: Record<Period, string> = {
  '1m': '1 mois',
  '3m': '3 mois',
  '6m': '6 mois',
  '1y': '1 an',
  all: 'Tout',
};

export function periodStart(p: Period, now = Date.now()): number {
  switch (p) {
    case '1m':
      return addMonths(now, -1).getTime();
    case '3m':
      return addMonths(now, -3).getTime();
    case '6m':
      return addMonths(now, -6).getTime();
    case '1y':
      return addMonths(now, -12).getTime();
    default:
      return 0;
  }
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const k = JSON.stringify(opts);
  let f = fmtCache.get(k);
  if (!f) {
    f = new Intl.DateTimeFormat('fr-CA', opts);
    fmtCache.set(k, f);
  }
  return f;
}

/** « samedi 5 décembre » */
export function fmtLongDate(t: number): string {
  const s = fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(t);
  const y = new Date(t).getFullYear();
  return y === new Date().getFullYear() ? s : `${s} ${y}`;
}

/** « 5 déc. 2026 » */
export function fmtShortDate(t: number): string {
  return fmt({ day: 'numeric', month: 'short', year: 'numeric' }).format(t);
}

/** « 5 déc. » */
export function fmtDayMonth(t: number): string {
  return fmt({ day: 'numeric', month: 'short' }).format(t);
}

export function fmtMonthYear(t: number): string {
  const s = fmt({ month: 'long', year: 'numeric' }).format(t);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function fmtTime(t: number): string {
  return fmt({ hour: '2-digit', minute: '2-digit' }).format(t);
}

/** « aujourd'hui », « hier », « il y a 3 jours », sinon date courte */
export function fmtRelativeDay(t: number, now = Date.now()): string {
  const diff = Math.round((startOfDay(now).getTime() - startOfDay(t).getTime()) / DAY);
  if (diff === 0) return 'aujourd’hui';
  if (diff === 1) return 'hier';
  if (diff > 1 && diff < 7) return `il y a ${diff} jours`;
  return fmtShortDate(t);
}

/** Valeur pour <input type="date"> */
export function toDateInput(t: number): string {
  return dayKey(t);
}

export function fromDateInput(s: string, hour = 12): number {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, hour, 0, 0, 0).getTime();
}
