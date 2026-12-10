import { scheduleIntervals } from './schedule';
import { dateKey } from './time';
import type { EmergencyConfig, Interval, LockData, LockStatus } from './types';

export const EMERGENCY_PER_DAY = 2;
export const DEFAULT_EMERGENCY: EmergencyConfig = { minutes: 5 };
export const TIMER_MIN_MINUTES = 5;
export const TIMER_MAX_MINUTES = 7 * 24 * 60;

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

/** now를 기준으로 고려할 모든 잠금 구간 (타이머 + 예약) */
function lockIntervals(d: LockData, now: number): Interval[] {
  const horizon = Math.max(now, ...d.timers.map(x => x.end)) + 2 * DAY;
  return [...d.timers, ...scheduleIntervals(d.schedules, now - 2 * DAY, horizon)];
}

const contains = (i: Interval, ts: number) => i.start <= ts && ts < i.end;

export function getLockStatus(d: LockData, now: number): LockStatus {
  const all = lockIntervals(d, now);
  const current = all.filter(i => contains(i, now));
  if (current.length === 0) return { inLockPeriod: false, enforced: false };

  let end = Math.max(...current.map(i => i.end));
  for (let grew = true; grew; ) {
    grew = false;
    for (const i of all) {
      if (i.start <= end && i.end > end) { end = i.end; grew = true; }
    }
  }
  const emergency = d.emergencies.find(e => contains(e, now));
  return {
    inLockPeriod: true,
    enforced: !emergency,
    periodEnd: end,
    ...(emergency ? { emergencyUntil: emergency.end } : {}),
  };
}

export function startTimer(d: LockData, minutes: number, now: number): LockData {
  if (!(minutes >= TIMER_MIN_MINUTES && minutes <= TIMER_MAX_MINUTES)) {
    throw new RangeError(`timer must be ${TIMER_MIN_MINUTES}..${TIMER_MAX_MINUTES} minutes`);
  }
  return { ...d, timers: [...d.timers, { start: now, end: now + minutes * MIN }] };
}

export function emergenciesLeft(d: LockData, now: number): number {
  const today = dateKey(now);
  const used = d.emergencies.filter(e => dateKey(e.start) === today).length;
  return Math.max(0, EMERGENCY_PER_DAY - used);
}

export function useEmergency(d: LockData, now: number, cfg: EmergencyConfig): LockData {
  if (!getLockStatus(d, now).enforced) throw new Error('not locked');
  if (emergenciesLeft(d, now) === 0) throw new Error('no emergency unlocks left today');
  return { ...d, emergencies: [...d.emergencies, { start: now, end: now + cfg.minutes * MIN }] };
}

export function canEditLockSettings(d: LockData, now: number): boolean {
  return !getLockStatus(d, now).inLockPeriod;
}
