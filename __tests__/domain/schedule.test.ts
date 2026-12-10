import { addSchedule, deleteSchedule, editSchedule, scheduleIntervals, visibleSchedules } from '../../src/domain/schedule';
import { parseHHMM } from '../../src/domain/time';

const t = (s: string) => new Date(s).getTime();
const now = t('2026-12-10T20:59:00'); // 목요일
const weekdays = [0, 1, 2, 3, 4];
const s = addSchedule([], { days: weekdays, start: parseHHMM('21:00'), end: parseHHMM('24:00') }, now, 'a');

test('added schedule applies today', () =>
  expect(scheduleIntervals(s, t('2026-12-10T00:00:00'), t('2026-12-11T00:00:00')))
    .toEqual([{ start: t('2026-12-10T21:00:00'), end: t('2026-12-11T00:00:00') }]));

test('delete right before start still locks today, not tomorrow', () => {
  const d = deleteSchedule(s, 'a', now);
  expect(scheduleIntervals(d, t('2026-12-10T00:00:00'), t('2026-12-12T00:00:00')))
    .toEqual([{ start: t('2026-12-10T21:00:00'), end: t('2026-12-11T00:00:00') }]);
});

test('edit applies from tomorrow', () => {
  const e = editSchedule(s, 'a', { days: weekdays, start: parseHHMM('22:00'), end: parseHHMM('24:00') }, now, 'b');
  const iv = scheduleIntervals(e, t('2026-12-10T00:00:00'), t('2026-12-12T00:00:00'));
  expect(iv.map(i => new Date(i.start).getHours())).toEqual([21, 22]);
});

test('overnight schedule still active after midnight', () => {
  const o = addSchedule([], { days: [3], start: parseHHMM('22:00'), end: parseHHMM('02:00') }, now, 'o');
  expect(scheduleIntervals(o, t('2026-12-11T01:00:00'), t('2026-12-11T01:00:01')))
    .toEqual([{ start: t('2026-12-10T22:00:00'), end: t('2026-12-11T02:00:00') }]);
});

test('weekday filter skips weekend', () =>
  expect(scheduleIntervals(s, t('2026-12-12T00:00:00'), t('2026-12-14T00:00:00'))).toEqual([]));

test('not-yet-started schedule is edited and deleted in place', () => {
  const e = editSchedule(s, 'a', { days: weekdays, start: parseHHMM('22:00'), end: parseHHMM('24:00') }, now, 'b');
  const e2 = editSchedule(e, 'b', { days: [0], start: parseHHMM('09:00'), end: parseHHMM('10:00') }, now, 'c');
  expect(e2.find(x => x.id === 'b')).toBeUndefined();
  expect(e2.find(x => x.id === 'c')?.activeFrom).toBe('2026-12-11');
  expect(deleteSchedule(e, 'b', now).find(x => x.id === 'b')).toBeUndefined();
});

test('visibleSchedules hides ended and shows pending', () => {
  const e = editSchedule(s, 'a', { days: weekdays, start: parseHHMM('22:00'), end: parseHHMM('24:00') }, now, 'b');
  expect(visibleSchedules(e, now).map(x => x.id).sort()).toEqual(['a', 'b']);
  expect(visibleSchedules(e, t('2026-12-11T09:00:00')).map(x => x.id)).toEqual(['b']);
});
