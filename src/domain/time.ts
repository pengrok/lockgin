import type { DateKey, Minutes } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

function fromKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function dateKey(ts: number): DateKey {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d.getTime());
}

/** 그 날짜의 로컬 자정 (epoch ms) */
export function startOfDay(key: DateKey): number {
  return fromKey(key).getTime();
}

/** 월=0 … 일=6 */
export function weekday(key: DateKey): number {
  return (fromKey(key).getDay() + 6) % 7;
}

/** 그 주 월요일 00:00 (epoch ms) */
export function startOfWeek(ts: number): number {
  const key = dateKey(ts);
  return startOfDay(addDays(key, -weekday(key)));
}

export function parseHHMM(s: string): Minutes {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
}
