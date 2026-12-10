import { requireOptionalNativeModule } from 'expo';

export type AndroidPermissionStatus = { accessibility: boolean; deviceAdmin: boolean };
export type IosPermissionStatus = { screenTime: boolean };

/** Android(Kotlin)와 iOS(Swift)가 같은 이름으로 구현한다. 플랫폼마다 있는 함수가 다르다 */
export type LockginNativeModule = {
  sync(planJson: string): Promise<void>;
  getPermissionStatus(): AndroidPermissionStatus | IosPermissionStatus;
  requestPermission(name: 'accessibility' | 'deviceAdmin' | 'screenTime'): Promise<void>;
  /** Android 전용 */
  listApps?(): Promise<{ packageName: string; label: string }[]>;
  /** iOS 전용 */
  pickApps?(current: string | null): Promise<string | null>;
};

/** 네이티브 모듈이 없는 환경(Jest, 웹, Expo Go)에서는 null */
export default requireOptionalNativeModule<LockginNativeModule>('LockginNative');
