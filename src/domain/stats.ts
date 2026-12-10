import { scheduleIntervals } from './schedule';
import { dateKey, startOfDay, startOfWeek } from './time';
import type { Interval, LockData } from './types';

export type Stats = { todayMs: number; weekMs: number; totalMs: number };

/** 겹치는 구간을 합친다 */
function union(list: Interval[]): Interval[] {
  const sorted = list.filter(i => i.end > i.start).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else out.push({ ...i });
  }
  return out;
}

/** a에서 b(합쳐진 구간들)를 뺀다 */
function subtract(a: Interval[], b: Interval[]): Interval[] {
  const out: Interval[] = [];
  for (const i of a) {
    let pieces = [i];
    for (const cut of b) {
      pieces = pieces.flatMap(p => {
        if (cut.end <= p.start || cut.start >= p.end) return [p];
        const res: Interval[] = [];
        if (cut.start > p.start) res.push({ start: p.start, end: cut.start });
        if (cut.end < p.end) res.push({ start: cut.end, end: p.end });
        return res;
      });
    }
    out.push(...pieces);
  }
  return out;
}

const overlap = (list: Interval[], from: number, to: number) =>
  list.reduce((sum, i) => sum + Math.max(0, Math.min(i.end, to) - Math.max(i.start, from)), 0);

export function computeStats(d: LockData, firstUseAt: number, now: number): Stats {
  const locked = union([...d.timers, ...scheduleIntervals(d.schedules, firstUseAt, now)]);
  const effective = subtract(locked, union(d.emergencies));
  return {
    todayMs: overlap(effective, Math.max(firstUseAt, startOfDay(dateKey(now))), now),
    weekMs: overlap(effective, Math.max(firstUseAt, startOfWeek(now)), now),
    totalMs: overlap(effective, firstUseAt, now),
  };
}
