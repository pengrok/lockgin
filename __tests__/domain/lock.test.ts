import {
  canEditLockSettings, emergenciesLeft, getLockStatus, startTimer, useEmergency,
} from '../../src/domain/lock';
import { addSchedule } from '../../src/domain/schedule';
import { parseHHMM } from '../../src/domain/time';
import type { LockData } from '../../src/domain/types';

const t = (s: string) => new Date(s).getTime();
const cfg = { minutes: 5 };
const empty: LockData = { timers: [], schedules: [], emergencies: [] };
const now = t('2026-12-10T10:00:00');

test('timer locks until end', () => {
  const d = startTimer(empty, 60, now);
  expect(getLockStatus(d, now + 1)).toMatchObject({ inLockPeriod: true, enforced: true, periodEnd: now + 3600_000 });
  expect(getLockStatus(d, now + 3600_000)).toMatchObject({ inLockPeriod: false, enforced: false });
});

test('timer range is 5 minutes to 1 week', () => {
  expect(() => startTimer(empty, 4, now)).toThrow(RangeError);
  expect(() => startTimer(empty, 10081, now)).toThrow(RangeError);
  expect(() => startTimer(empty, 10080, now)).not.toThrow();
});

test('emergency unlocks for 5 minutes then relocks', () => {
  const d = useEmergency(startTimer(empty, 60, now), now, cfg);
  expect(getLockStatus(d, now + 1)).toMatchObject({ enforced: false, inLockPeriod: true, emergencyUntil: now + 5 * 60_000 });
  expect(getLockStatus(d, now + 5 * 60_000).enforced).toBe(true);
});

test('emergency not allowed when not locked', () =>
  expect(() => useEmergency(empty, now, cfg)).toThrow());

test('only 2 emergencies per day, reset at local midnight', () => {
  const late = t('2026-12-10T23:58:00');
  let d = startTimer(empty, 720, late - 60 * 60_000);
  d = useEmergency(d, late - 30 * 60_000, cfg);
  d = useEmergency(d, late, cfg); // 00:03까지 해제
  expect(emergenciesLeft(d, late + 60_000)).toBe(0);
  expect(() => useEmergency(d, late + 60_000, cfg)).toThrow(); // 23:59, 오늘 횟수 소진
});

test('new day restores 2 emergencies even right after a cross-midnight window', () => {
  const late = t('2026-12-10T23:58:00');
  let d = startTimer(empty, 720, late - 60 * 60_000);
  d = useEmergency(d, late - 30 * 60_000, cfg);
  d = useEmergency(d, late, cfg);
  expect(emergenciesLeft(d, t('2026-12-11T00:10:00'))).toBe(2);
  expect(() => useEmergency(d, t('2026-12-11T00:10:00'), cfg)).not.toThrow();
});

test('settings locked during lock and during emergency window', () => {
  const d = useEmergency(startTimer(empty, 60, now), now, cfg);
  expect(canEditLockSettings(d, now + 1)).toBe(false);
  expect(canEditLockSettings(d, now + 3600_000)).toBe(true);
});

test('overlapping timer and schedule end at the later one', () => {
  const sch = addSchedule([], { days: [3], start: parseHHMM('10:30'), end: parseHHMM('12:00') }, now, 's');
  const d = startTimer({ ...empty, schedules: sch }, 60, now);
  expect(getLockStatus(d, now + 1).periodEnd).toBe(t('2026-12-10T12:00:00'));
});

test('schedule alone locks', () => {
  const sch = addSchedule([], { days: [3], start: parseHHMM('09:00'), end: parseHHMM('11:00') }, now, 's');
  expect(getLockStatus({ ...empty, schedules: sch }, now)).toMatchObject({ enforced: true, periodEnd: t('2026-12-10T11:00:00') });
});
