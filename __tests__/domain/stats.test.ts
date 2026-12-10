import { computeStats } from '../../src/domain/stats';
import { addSchedule } from '../../src/domain/schedule';
import { parseHHMM } from '../../src/domain/time';
import type { LockData } from '../../src/domain/types';

const t = (s: string) => new Date(s).getTime();
const H = 3600_000;
const M = 60_000;
const empty: LockData = { timers: [], schedules: [], emergencies: [] };

test('overlap counted once, emergency subtracted', () => {
  const now = t('2026-12-10T12:00:00');
  const sch = addSchedule([], { days: [3], start: parseHHMM('10:30'), end: parseHHMM('11:30') }, t('2026-12-10T08:00:00'), 's');
  const d: LockData = {
    timers: [{ start: t('2026-12-10T10:00:00'), end: t('2026-12-10T11:00:00') }],
    schedules: sch,
    emergencies: [{ start: t('2026-12-10T10:10:00'), end: t('2026-12-10T10:15:00') }],
  };
  expect(computeStats(d, t('2026-12-10T08:00:00'), now).todayMs).toBe(85 * M);
});

test('overnight schedule splits across days', () => {
  const sch = addSchedule([], { days: [3], start: parseHHMM('22:00'), end: parseHHMM('02:00') }, t('2026-12-10T08:00:00'), 'o');
  const s = computeStats({ ...empty, schedules: sch }, t('2026-12-10T08:00:00'), t('2026-12-11T03:00:00'));
  expect(s.todayMs).toBe(2 * H);
  expect(s.totalMs).toBe(4 * H);
});

test('week starts Monday', () => {
  const d: LockData = { ...empty, timers: [
    { start: t('2026-12-13T10:00:00'), end: t('2026-12-13T11:00:00') }, // 일요일
    { start: t('2026-12-14T10:00:00'), end: t('2026-12-14T11:00:00') }, // 월요일
  ] };
  const s = computeStats(d, t('2026-12-13T00:00:00'), t('2026-12-14T12:00:00'));
  expect(s.weekMs).toBe(H);
  expect(s.totalMs).toBe(2 * H);
});

test('future part of running lock not counted', () => {
  const d: LockData = { ...empty, timers: [{ start: t('2026-12-10T10:00:00'), end: t('2026-12-10T11:00:00') }] };
  expect(computeStats(d, t('2026-12-10T08:00:00'), t('2026-12-10T10:20:00')).todayMs).toBe(20 * M);
});

test('schedule occurrences before first use are not counted', () => {
  const sch = addSchedule([], { days: [0, 1, 2, 3, 4, 5, 6], start: parseHHMM('09:00'), end: parseHHMM('10:00') }, t('2026-12-10T08:00:00'), 's');
  expect(computeStats({ ...empty, schedules: sch }, t('2026-12-10T09:30:00'), t('2026-12-10T12:00:00')).totalMs).toBe(30 * M);
});
