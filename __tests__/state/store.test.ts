import { getLockStatus } from '../../src/domain/lock';
import { parseHHMM } from '../../src/domain/time';
import { createLockStore, LockedError } from '../../src/state/store';
import type { AppState } from '../../src/state/storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const t = (s: string) => new Date(s).getTime();

beforeEach(async () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage');
  await AsyncStorage.clear();
});

test('lock survives restart and still blocks edits', async () => {
  const clock = t('2026-12-10T10:00:00');
  const a = createLockStore({ now: () => clock, newId: () => 'x', onChange: () => {} });
  await a.getState().hydrate();
  a.getState().startTimer(60);
  await a.getState().flush();
  const b = createLockStore({ now: () => clock + 60_000, newId: () => 'y', onChange: () => {} });
  await b.getState().hydrate();
  expect(getLockStatus(b.getState().app.lock, clock + 60_000).enforced).toBe(true);
  expect(() => b.getState().setTarget({ platform: 'android', mode: 'full', packages: [] })).toThrow(LockedError);
  expect(() => b.getState().addSchedule({ days: [3], start: parseHHMM('21:00'), end: parseHHMM('22:00') })).toThrow(LockedError);
});

test('onChange called with new state after each action', async () => {
  const seen: AppState[] = [];
  const s = createLockStore({ now: () => t('2026-12-10T10:00:00'), newId: () => 'x', onChange: st => seen.push(st) });
  await s.getState().hydrate();
  seen.length = 0;
  s.getState().startTimer(30);
  expect(seen).toHaveLength(1);
  expect(seen[0].lock.timers).toHaveLength(1);
});

test('fresh install sets firstUseAt', async () => {
  const now = t('2026-12-10T10:00:00');
  const s = createLockStore({ now: () => now, newId: () => 'x', onChange: () => {} });
  await s.getState().hydrate();
  expect(s.getState().hydrated).toBe(true);
  expect(s.getState().app.firstUseAt).toBe(now);
});

test('schedule edits allowed when unlocked', async () => {
  const s = createLockStore({ now: () => t('2026-12-10T10:00:00'), newId: () => 'id1', onChange: () => {} });
  await s.getState().hydrate();
  s.getState().addSchedule({ days: [3], start: parseHHMM('21:00'), end: parseHHMM('22:00') });
  expect(s.getState().app.lock.schedules.map(x => x.id)).toEqual(['id1']);
});
