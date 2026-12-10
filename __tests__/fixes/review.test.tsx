import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { computeStats } from '../../src/domain/stats';
import { addSchedule } from '../../src/domain/schedule';
import { getLockStatus } from '../../src/domain/lock';
import { parseHHMM } from '../../src/domain/time';
import type { LockData } from '../../src/domain/types';
import { FakeEngine } from '../../src/engine/FakeEngine';
import { HomeScreen } from '../../src/screens/HomeScreen';
import { SchedulesScreen } from '../../src/screens/SchedulesScreen';
import { createLockStore } from '../../src/state/store';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));

const AsyncStorage = require('@react-native-async-storage/async-storage');
const t = (s: string) => new Date(s).getTime();
const empty: LockData = { timers: [], schedules: [], emergencies: [] };

beforeEach(async () => { await AsyncStorage.clear(); jest.restoreAllMocks(); });

test('#1 a failed save does not block later saves', async () => {
  const now = t('2026-12-10T10:00:00');
  const a = createLockStore({ now: () => now, newId: () => 'x', onChange: () => {} });
  await a.getState().hydrate();
  AsyncStorage.setItem.mockImplementationOnce(() => Promise.reject(new Error('disk full')));
  a.getState().startTimer(30);
  await a.getState().flush().catch(() => {});
  a.getState().startTimer(120);
  await a.getState().flush().catch(() => {});
  const b = createLockStore({ now: () => now, newId: () => 'y', onChange: () => {} });
  await b.getState().hydrate();
  expect(b.getState().app.lock.timers).toHaveLength(2);
});

test('#2 pressing delete after a lock started does not throw and explains', async () => {
  let clock = t('2026-12-09T09:00:00');
  const store = createLockStore({ now: () => clock, newId: () => 'a', onChange: () => {} });
  await store.getState().hydrate();
  store.getState().addSchedule({ days: [3], start: parseHHMM('21:00'), end: parseHHMM('22:00') });
  clock = t('2026-12-10T20:59:30');
  await render(<SchedulesScreen store={store} now={() => clock} />);
  clock = t('2026-12-10T21:00:10');
  await fireEvent.press(screen.getByRole('button', { name: '삭제' }));
  expect(screen.getAllByText('잠금 중에는 바꿀 수 없어요').length).toBeGreaterThan(0);
  expect(store.getState().app.lock.schedules[0].activeUntil).toBeUndefined();
});

test('#3 adding a schedule does not credit time before it was created', () => {
  const at = t('2026-12-10T23:00:00');
  const sch = addSchedule([], { days: [0, 1, 2, 3, 4, 5, 6], start: parseHHMM('00:00'), end: parseHHMM('22:00') }, at, 's');
  expect(computeStats({ ...empty, schedules: sch }, t('2026-12-01T00:00:00'), at).todayMs).toBe(0);
});

test('#3 schedule added mid-window still locks now and counts from creation', () => {
  const at = t('2026-12-10T10:00:00');
  const sch = addSchedule([], { days: [3], start: parseHHMM('09:00'), end: parseHHMM('11:00') }, at, 's');
  const d = { ...empty, schedules: sch };
  expect(getLockStatus(d, at).enforced).toBe(true);
  expect(computeStats(d, t('2026-12-01T00:00:00'), t('2026-12-10T10:30:00')).todayMs).toBe(30 * 60_000);
});

test('#4 stats over a year of history stays fast', () => {
  const start = t('2025-12-10T00:00:00');
  const now = t('2026-12-10T12:00:00');
  const sch = addSchedule(
    addSchedule([], { days: [0, 1, 2, 3, 4, 5, 6], start: parseHHMM('07:00'), end: parseHHMM('08:00') }, start, 'a'),
    { days: [0, 1, 2, 3, 4, 5, 6], start: parseHHMM('21:00'), end: parseHHMM('23:00') }, start, 'b');
  const timers = [], emergencies = [];
  for (let i = 0; i < 365; i++) {
    const day = start + i * 86_400_000;
    timers.push({ start: day + 14 * 3600_000, end: day + 16 * 3600_000 });
    emergencies.push({ start: day + 7 * 3600_000 + 60_000, end: day + 7 * 3600_000 + 6 * 60_000 });
    emergencies.push({ start: day + 21 * 3600_000 + 60_000, end: day + 21 * 3600_000 + 6 * 60_000 });
  }
  const d = { timers, schedules: sch, emergencies };
  computeStats(d, start, now);
  const t0 = performance.now();
  for (let i = 0; i < 5; i++) computeStats(d, start, now);
  expect((performance.now() - t0) / 5).toBeLessThan(20);
});

test('#5 corrupt saved data still opens the app and keeps a backup', async () => {
  await AsyncStorage.setItem('lockgin/state', '{"version":1,"firstUse');
  const s = createLockStore({ now: () => 1, newId: () => 'x', onChange: () => {} });
  await s.getState().hydrate();
  expect(s.getState().hydrated).toBe(true);
  const keys: string[] = await AsyncStorage.getAllKeys();
  expect(keys.some(k => k.startsWith('lockgin/backup/'))).toBe(true);
});

test('#5 unknown version is backed up, not silently overwritten', async () => {
  await AsyncStorage.setItem('lockgin/state', JSON.stringify({ version: 2, data: 'future' }));
  const s = createLockStore({ now: () => 1, newId: () => 'x', onChange: () => {} });
  await s.getState().hydrate();
  const keys: string[] = await AsyncStorage.getAllKeys();
  const backup = keys.find(k => k.startsWith('lockgin/backup/'))!;
  expect(JSON.parse(await AsyncStorage.getItem(backup)).version).toBe(2);
});

test('#6 home warns when nothing is selected to lock', async () => {
  const now = t('2026-12-10T10:00:00');
  const store = createLockStore({ now: () => now, newId: () => 'x', onChange: () => {} });
  await store.getState().hydrate();
  store.getState().setTarget({ platform: 'android', mode: 'apps', allExcept: false, packages: [] });
  await render(<HomeScreen store={store} engine={new FakeEngine()} now={() => now} />);
  await act(async () => {});
  expect(screen.getByText('잠글 앱을 아직 고르지 않았어요')).toBeTruthy();
});
