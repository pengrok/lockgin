import type { EnforcementPlan } from '../../src/domain/types';
import { NativeEngine } from '../../src/engine/NativeEngine';
import type { LockginNativeModule } from '../../modules/lockgin-native';

function fakeModule(status: Record<string, boolean>): LockginNativeModule & { synced: string[]; asked: string[] } {
  const synced: string[] = [];
  const asked: string[] = [];
  return {
    synced,
    asked,
    sync: async (json: string) => { synced.push(json); },
    getPermissionStatus: () => status as never,
    requestPermission: async (name: string) => { asked.push(name); },
    listApps: async () => [{ packageName: 'com.a', label: 'A' }],
    pickApps: async (current: string | null) => current ?? 'picked',
  };
}

const plan: EnforcementPlan = {
  target: { platform: 'android', mode: 'apps', allExcept: true, packages: ['com.kakao.talk'] },
  timerUntil: 1797000000000,
  schedules: [],
  emergencyUntil: null,
};

describe('NativeEngine', () => {
  it('android: missing lists only the permissions that are off', async () => {
    const e = new NativeEngine(fakeModule({ accessibility: true, deviceAdmin: false }), 'android');
    expect(await e.getPermissionStatus()).toEqual({ granted: false, missing: ['deviceAdmin'] });
  });

  it('android: granted when both are on', async () => {
    const e = new NativeEngine(fakeModule({ accessibility: true, deviceAdmin: true }), 'android');
    expect(await e.getPermissionStatus()).toEqual({ granted: true, missing: [] });
  });

  it('ios: screenTime only', async () => {
    const e = new NativeEngine(fakeModule({ screenTime: false }), 'ios');
    expect(await e.getPermissionStatus()).toEqual({ granted: false, missing: ['screenTime'] });
  });

  it('sync sends the plan as JSON', async () => {
    const m = fakeModule({});
    await new NativeEngine(m, 'android').sync(plan);
    expect(JSON.parse(m.synced[0])).toEqual(plan);
  });

  it('requestPermission passes the name through', async () => {
    const m = fakeModule({});
    await new NativeEngine(m, 'android').requestPermission('deviceAdmin');
    expect(m.asked).toEqual(['deviceAdmin']);
  });

  it('exposes only the platform picker', async () => {
    const a = new NativeEngine(fakeModule({}), 'android');
    const i = new NativeEngine(fakeModule({}), 'ios');
    expect(await a.listAndroidApps!()).toEqual([{ packageName: 'com.a', label: 'A' }]);
    expect(a.pickIosApps).toBeUndefined();
    expect(await i.pickIosApps!('cur')).toBe('cur');
    expect(i.listAndroidApps).toBeUndefined();
  });
});
