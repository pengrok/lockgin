import { Platform } from 'react-native';
import LockginNative from '../../modules/lockgin-native';
import { FakeEngine } from './FakeEngine';
import type { LockEngine } from './LockEngine';
import { NativeEngine } from './NativeEngine';

let engine: LockEngine | null = null;

/** 네이티브 모듈이 있으면(개발·배포 빌드) 실제 엔진, 없으면(Jest, 웹, Expo Go) 가짜 엔진 */
export function getEngine(): LockEngine {
  if (engine) return engine;
  const os = Platform.OS;
  engine = LockginNative && (os === 'ios' || os === 'android') ? new NativeEngine(LockginNative, os) : new FakeEngine();
  return engine;
}
