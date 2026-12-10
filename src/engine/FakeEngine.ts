import type { EnforcementPlan } from '../domain/types';
import type { AndroidApp, LockEngine, PermissionStatus } from './LockEngine';

/** 네이티브 모듈이 생기기 전까지 쓰는 개발·테스트용 엔진 */
export class FakeEngine implements LockEngine {
  platform = 'fake' as const;
  lastPlan: EnforcementPlan | null = null;
  status: PermissionStatus = { granted: true, missing: [] };
  requested: string[] = [];

  async getPermissionStatus() {
    return this.status;
  }
  async requestPermission(p: PermissionStatus['missing'][number]) {
    this.requested.push(p);
  }
  async sync(plan: EnforcementPlan) {
    this.lastPlan = plan;
  }
  async pickIosApps() {
    return 'fake-selection';
  }
  async listAndroidApps(): Promise<AndroidApp[]> {
    return [
      { packageName: 'com.google.android.youtube', label: 'YouTube' },
      { packageName: 'com.instagram.android', label: 'Instagram' },
      { packageName: 'com.kakao.talk', label: '카카오톡' },
      { packageName: 'com.supercell.clashroyale', label: 'Clash Royale' },
      { packageName: 'com.android.chrome', label: 'Chrome' },
    ];
  }
}
