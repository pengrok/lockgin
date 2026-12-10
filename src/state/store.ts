import { Platform } from 'react-native';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { buildEnforcementPlan } from '../domain/plan';
import { getEngine } from '../engine';
import * as lock from '../domain/lock';
import * as schedule from '../domain/schedule';
import type { EmergencyConfig, Schedule } from '../domain/types';
import { loadState, saveState, type AppState, type LockTarget } from './storage';

export class LockedError extends Error {
  constructor() {
    super('잠금 중에는 바꿀 수 없어요');
    this.name = 'LockedError';
  }
}

type Rule = Pick<Schedule, 'days' | 'start' | 'end'>;

export type LockStoreState = {
  app: AppState;
  hydrated: boolean;
  hydrate(): Promise<void>;
  /** 진행 중인 저장이 끝날 때까지 기다림 */
  flush(): Promise<void>;
  startTimer(minutes: number): void;
  useEmergency(): void;
  addSchedule(rule: Rule): void;
  editSchedule(id: string, rule: Rule): void;
  deleteSchedule(id: string): void;
  setTarget(t: LockTarget): void;
};

export type LockStoreDeps = {
  now: () => number;
  newId: () => string;
  onChange: (s: AppState) => void;
  emergency?: EmergencyConfig;
};

export function defaultTarget(): LockTarget {
  return Platform.OS === 'ios'
    ? { platform: 'ios', selection: null }
    : { platform: 'android', mode: 'apps', allExcept: false, packages: [] };
}

function initialState(now: number): AppState {
  return { version: 1, firstUseAt: now, lock: { timers: [], schedules: [], emergencies: [] }, target: defaultTarget() };
}

export function createLockStore(deps: LockStoreDeps): StoreApi<LockStoreState> {
  let pending: Promise<void> = Promise.resolve();
  const emergency = deps.emergency ?? lock.DEFAULT_EMERGENCY;

  return createStore<LockStoreState>((set, get) => {
    const commit = (app: AppState) => {
      set({ app });
      pending = pending.catch(() => {}).then(() => saveState(app));
      deps.onChange(app);
    };
    const guardEdit = () => {
      if (!lock.canEditLockSettings(get().app.lock, deps.now())) throw new LockedError();
    };
    const updateLock = (fn: (l: AppState['lock']) => AppState['lock']) =>
      commit({ ...get().app, lock: fn(get().app.lock) });

    return {
      app: initialState(deps.now()),
      hydrated: false,
      async hydrate() {
        const saved = await loadState().catch(() => null);
        const app = saved ?? initialState(deps.now());
        set({ app, hydrated: true });
        if (!saved) await saveState(app).catch(() => {});
        deps.onChange(app);
      },
      flush: () => pending,
      startTimer(minutes) {
        updateLock(l => lock.startTimer(l, minutes, deps.now()));
      },
      useEmergency() {
        updateLock(l => lock.useEmergency(l, deps.now(), emergency));
      },
      addSchedule(rule) {
        guardEdit();
        updateLock(l => ({ ...l, schedules: schedule.addSchedule(l.schedules, rule, deps.now(), deps.newId()) }));
      },
      editSchedule(id, rule) {
        guardEdit();
        updateLock(l => ({ ...l, schedules: schedule.editSchedule(l.schedules, id, rule, deps.now(), deps.newId()) }));
      },
      deleteSchedule(id) {
        guardEdit();
        updateLock(l => ({ ...l, schedules: schedule.deleteSchedule(l.schedules, id, deps.now()) }));
      },
      setTarget(target) {
        guardEdit();
        commit({ ...get().app, target });
      },
    };
  });
}

/** 앱 전체에서 쓰는 기본 스토어: 상태가 바뀔 때마다 엔진에 집행 계획을 보낸다 */
export const lockStore = createLockStore({
  now: Date.now,
  newId: () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  onChange: app => {
    void getEngine().sync(buildEnforcementPlan(app, Date.now()));
  },
});

export function useLockStore<T>(selector: (s: LockStoreState) => T): T {
  return useStore(lockStore, selector);
}
