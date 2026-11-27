export interface Period { year: number; quarter: number }

export const MIN_YEAR = 2000;
export const MAX_YEAR = 2100;

export function currentPeriod(now = new Date()): Period {
  return { year: now.getFullYear(), quarter: Math.ceil((now.getMonth() + 1) / 3) };
}

/** "2026-02-14" belongs to Q1 2026. */
export function inPeriod(date: string, { year, quarter }: Period): boolean {
  return date.startsWith(String(year)) && Math.ceil(Number(date.slice(5, 7)) / 3) === quarter;
}

export const quarterLabel = (quarter: number) => `${quarter}.º trimestre`;
export const shortPeriod = ({ year, quarter }: Period) => `T${quarter} ${year}`;

export function validYear(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_YEAR && value <= MAX_YEAR;
}
