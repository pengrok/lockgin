import type { LockginNativeModule } from '../../modules/lockgin-native';
import type { EnforcementPlan } from '../domain/types';
import type { AndroidApp, LockEngine, Permission, PermissionStatus } from './LockEngine';

const NEEDED: Record<'ios' | 'android', Permission[]> = {
  android: ['accessibility', 'deviceAdmin'],
  ios: ['screenTime'],
};

/** 네이티브 모듈(modules/lockgin-native)에 연결한 실제 잠금 엔진 */
export class NativeEngine implements LockEngine {
  pickIosApps?: (current: string | null) => Promise<string | null>;
  listAndroidApps?: () => Promise<AndroidApp[]>;

  constructor(
    private mod: LockginNativeModule,
    public platform: 'ios' | 'android',
  ) {
    if (platform === 'ios' && mod.pickApps) this.pickIosApps = c => mod.pickApps!(c);
    if (platform === 'android' && mod.listApps) this.listAndroidApps = () => mod.listApps!();
  }

  async getPermissionStatus(): Promise<PermissionStatus> {
    const status = this.mod.getPermissionStatus() as Partial<Record<Permission, boolean>>;
    const missing = NEEDED[this.platform].filter(p => !status[p]);
    return { granted: missing.length === 0, missing };
  }

  async requestPermission(p: Permission) {
    if (p === 'overlay') return; // 쓰지 않는 권한
    await this.mod.requestPermission(p);
  }

  async sync(plan: EnforcementPlan) {
    await this.mod.sync(JSON.stringify(plan));
  }
}
