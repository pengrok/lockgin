import { buildEnforcementPlan } from '../../src/domain/plan';
import { startTimer, useEmergency } from '../../src/domain/lock';
import { addSchedule, deleteSchedule, editSchedule } from '../../src/domain/schedule';
import { parseHHMM } from '../../src/domain/time';
import { FakeEngine } from '../../src/engine/FakeEngine';
import { createLockStore } from '../../src/state/store';
import type { AppState } from '../../src/state/storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const t = (s: string) => new Date(s).getTime();
const now = t('2026-12-10T10:00:00');
const base: AppState = {
  version: 1, firstUseAt: now,
  lock: { timers: [], schedules: [], emergencies: [] },
  target: { platform: 'android', mode: 'apps', allExcept: false, packages: ['com.game'] },
};
const rule = { days: [3], start: parseHHMM('21:00'), end: parseHHMM('22:00') };

test('plan includes future-effective schedules and drops expired ones', () => {
  let sch = addSchedule([], rule, t('2026-12-08T09:00:00'), 'a');
  sch = editSchedule(sch, 'a', { ...rule, start: parseHHMM('20:00') }, t('2026-12-09T09:00:00'), 'b'); // a: until 12-10, b: from 12-10
  sch = addSchedule(sch, rule, now, 'c');
  sch = editSchedule(sch, 'c', { ...rule, start: parseHHMM('19:00') }, now, 'd'); // c: until 12-11, d: from 12-11
  const plan = buildEnforcementPlan({ ...base, lock: { ...base.lock, schedules: sch } }, now);
  expect(plan.schedules.map(s => s.id).sort()).toEqual(['b', 'c', 'd']);
});

test('timerUntil null when no running timer, else latest end', () => {
  const ended = startTimer(base.lock, 30, now - 3600_000);
  expect(buildEnforcementPlan({ ...base, lock: ended }, now).timerUntil).toBeNull();
  const running = startTimer(startTimer(base.lock, 60, now), 30, now);
  expect(buildEnforcementPlan({ ...base, lock: running }, now).timerUntil).toBe(now + 3600_000);
});

test('emergencyUntil set only during emergency', () => {
  const l = useEmergency(startTimer(base.lock, 60, now), now, { minutes: 5 });
  expect(buildEnforcementPlan({ ...base, lock: l }, now + 1).emergencyUntil).toBe(now + 5 * 60_000);
  expect(buildEnforcementPlan({ ...base, lock: l }, now + 5 * 60_000).emergencyUntil).toBeNull();
});

test('plan carries target', () =>
  expect(buildEnforcementPlan(base, now).target).toEqual(base.target));

test('store calls engine.sync on change', async () => {
  const engine = new FakeEngine();
  const store = createLockStore({
    now: () => now, newId: () => 'x',
    onChange: app => { void engine.sync(buildEnforcementPlan(app, now)); },
  });
  await store.getState().hydrate();
  store.getState().startTimer(60);
  expect(engine.lastPlan?.timerUntil).toBe(now + 3600_000);
});

test('deleted schedule still in plan until tomorrow', () => {
  const sch = deleteSchedule(addSchedule([], rule, t('2026-12-08T09:00:00'), 'a'), 'a', now);
  expect(buildEnforcementPlan({ ...base, lock: { ...base.lock, schedules: sch } }, now).schedules).toHaveLength(1);
  expect(buildEnforcementPlan({ ...base, lock: { ...base.lock, schedules: sch } }, t('2026-12-11T09:00:00')).schedules).toHaveLength(0);
});

test('overnight occurrence that started yesterday stays in plan after midnight', () => {
  const overnight = { days: [2], start: parseHHMM('22:00'), end: parseHHMM('02:00') }; // 수요일 밤
  const sch = deleteSchedule(addSchedule([], overnight, t('2026-12-08T09:00:00'), 'o'), 'o', t('2026-12-09T09:00:00')); // until 12-10
  const plan = buildEnforcementPlan({ ...base, lock: { ...base.lock, schedules: sch } }, t('2026-12-10T01:00:00'));
  expect(plan.schedules.map(s => s.id)).toEqual(['o']);
});
