import { addDays, dateKey, parseHHMM, startOfWeek, weekday } from '../../src/domain/time';

const t = (s: string) => new Date(s).getTime(); // 로컬 시간 문자열

test('dateKey uses local date', () => expect(dateKey(t('2026-12-10T23:59:00'))).toBe('2026-12-10'));
test('addDays crosses month and year', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'));
test('addDays negative', () => expect(addDays('2027-03-01', -1)).toBe('2027-02-28'));
test('startOfWeek is Monday 00:00', () =>
  expect(startOfWeek(t('2026-12-13T10:00:00'))).toBe(t('2026-12-07T00:00:00')));
test('startOfWeek on Monday is same day', () =>
  expect(startOfWeek(t('2026-12-07T00:00:00'))).toBe(t('2026-12-07T00:00:00')));
test('parseHHMM', () => {
  expect(parseHHMM('21:30')).toBe(1290);
  expect(parseHHMM('24:00')).toBe(1440);
});
test('weekday Monday=0 Sunday=6', () => {
  expect(weekday('2026-12-07')).toBe(0);
  expect(weekday('2026-12-13')).toBe(6);
});
