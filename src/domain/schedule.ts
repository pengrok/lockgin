import { addDays, dateKey, startOfDay, weekday } from './time';
import type { DateKey, Interval, Schedule } from './types';

type Rule = Pick<Schedule, 'days' | 'start' | 'end'>;

const MIN = 60_000;

export function addSchedule(list: Schedule[], s: Rule, now: number, id: string): Schedule[] {
  return [...list, { ...s, id, activeFrom: dateKey(now), createdAt: now }];
}

/** 아직 시작 전(activeFrom > 오늘)인 예약인지 */
const notStarted = (s: Schedule, today: DateKey) => s.activeFrom > today;

export function editSchedule(list: Schedule[], id: string, patch: Rule, now: number, newId: string): Schedule[] {
  const today = dateKey(now);
  const tomorrow = addDays(today, 1);
  const old = list.find(s => s.id === id);
  if (!old) return list;
  if (notStarted(old, today)) {
    return list.map(s => (s.id === id ? { ...s, ...patch, id: newId } : s));
  }
  return [
    ...list.map(s => (s.id === id ? { ...s, activeUntil: tomorrow } : s)),
    { ...patch, id: newId, activeFrom: tomorrow },
  ];
}

export function deleteSchedule(list: Schedule[], id: string, now: number): Schedule[] {
  const today = dateKey(now);
  const old = list.find(s => s.id === id);
  if (!old) return list;
  if (notStarted(old, today)) return list.filter(s => s.id !== id);
  return list.map(s => (s.id === id ? { ...s, activeUntil: addDays(today, 1) } : s));
}

const validOn = (s: Schedule, key: DateKey) =>
  s.activeFrom <= key && (s.activeUntil === undefined || key < s.activeUntil);

export function scheduleIntervals(list: Schedule[], from: number, to: number): Interval[] {
  const out: Interval[] = [];
  const last = dateKey(to);
  for (let key = addDays(dateKey(from), -1); key <= last; key = addDays(key, 1)) {
    const day = startOfDay(key);
    const wd = weekday(key);
    for (const s of list) {
      if (!validOn(s, key) || !s.days.includes(wd)) continue;
      let start = day + s.start * MIN;
      const end = day + (s.end <= s.start ? s.end + 1440 : s.end) * MIN;
      if (key === s.activeFrom && s.createdAt !== undefined) start = Math.max(start, s.createdAt);
      if (start < end && start < to && end > from) out.push({ start, end });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

export function visibleSchedules(list: Schedule[], now: number): Schedule[] {
  const today = dateKey(now);
  return list.filter(s => s.activeUntil === undefined || s.activeUntil > today);
}
