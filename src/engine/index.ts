import { FakeEngine } from './FakeEngine';
import type { LockEngine } from './LockEngine';

let engine: LockEngine | null = null;

/** 플랫폼별 엔진. 계획 2·3에서 네이티브 엔진으로 교체한다. */
export function getEngine(): LockEngine {
  return (engine ??= new FakeEngine());
}
