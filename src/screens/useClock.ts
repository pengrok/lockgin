import { useEffect, useState } from 'react';
import { LockedError } from '../state/store';

/** 1초마다 다시 그려서 잠금 시작·끝을 화면에 반영한다 */
export function useClock(now: () => number): number {
  const [tick, setTick] = useState(now());
  useEffect(() => {
    const id = setInterval(() => setTick(now()), 1000);
    return () => clearInterval(id);
  }, [now]);
  return Math.max(tick, now());
}

/** 잠금이 막 시작돼 스토어가 거부하면 앱이 죽지 않고 안내만 한다 */
export function guarded(onLocked: (msg: string) => void) {
  return async (fn: () => unknown) => {
    try {
      await fn();
    } catch (e) {
      if (e instanceof LockedError) onLocked(e.message);
      else throw e;
    }
  };
}
