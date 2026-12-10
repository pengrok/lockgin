import type { EnforcementPlan } from '../domain/types';

export type Permission = 'screenTime' | 'accessibility' | 'deviceAdmin' | 'overlay';
export type PermissionStatus = { granted: boolean; missing: Permission[] };
export type AndroidApp = { packageName: string; label: string };

/** 네이티브 잠금 구현과의 연결 규칙. 계획 2(Android)와 계획 3(iOS)이 구현한다. */
export interface LockEngine {
  platform: 'ios' | 'android' | 'fake';
  getPermissionStatus(): Promise<PermissionStatus>;
  /** 권한을 주는 시스템 화면이나 요청을 연다 */
  requestPermission(p: Permission): Promise<void>;
  /** 앱이 꺼져 있어도 네이티브가 이 계획대로 막는다 */
  sync(plan: EnforcementPlan): Promise<void>;
  /** iOS: Apple 앱 선택 화면. 취소하면 current를 돌려준다 */
  pickIosApps?(current: string | null): Promise<string | null>;
  /** Android: 런처에 보이는 앱 목록 (Lockgin 자신 제외) */
  listAndroidApps?(): Promise<AndroidApp[]>;
}
