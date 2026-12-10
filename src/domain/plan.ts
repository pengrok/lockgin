import { dateKey } from './time';
import type { AppState, EnforcementPlan, Schedule } from './types';

export function buildEnforcementPlan(s: AppState, now: number): EnforcementPlan {
  const today = dateKey(now);
  // 오늘부터 무효인 예약이라도, 자정을 넘기는 예약은 어제 시작한 구간이 아직 진행 중일 수 있어 남긴다.
  const keep = (x: Schedule) =>
    x.activeUntil === undefined || x.activeUntil > today || (x.activeUntil === today && x.end <= x.start);
  const running = s.lock.timers.filter(t => t.end > now);
  const emergency = s.lock.emergencies.find(e => e.start <= now && now < e.end);
  return {
    target: s.target,
    timerUntil: running.length ? Math.max(...running.map(t => t.end)) : null,
    schedules: s.lock.schedules.filter(keep),
    emergencyUntil: emergency ? emergency.end : null,
  };
}
