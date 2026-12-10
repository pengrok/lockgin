/** 로컬 날짜 키 `YYYY-MM-DD` */
export type DateKey = string;
/** 자정부터 지난 분 (0~1440) */
export type Minutes = number;

export type Schedule = {
  id: string;
  /** 월=0 … 일=6, 구간이 "시작하는" 요일 */
  days: number[];
  start: Minutes;
  /** end <= start 이면 다음 날로 넘어감 */
  end: Minutes;
  /** 이 날짜에 시작하는 구간부터 유효 */
  activeFrom: DateKey;
  /** 이 날짜에 시작하는 구간부터 무효 (exclusive) */
  activeUntil?: DateKey;
  /** 추가한 시각. 추가한 날의 구간은 이 시각 이전을 잠그거나 세지 않는다 */
  createdAt?: number;
};

/** epoch ms, [start, end) */
export type Interval = { start: number; end: number };

export type EmergencyConfig = { minutes: number };

export type LockData = { timers: Interval[]; schedules: Schedule[]; emergencies: Interval[] };

export type LockStatus = {
  /** 타이머나 예약 구간 안 (긴급 해제 중에도 true) */
  inLockPeriod: boolean;
  /** 실제로 막고 있는지 (긴급 해제 중이면 false) */
  enforced: boolean;
  /** 이어지는 잠금 구간들이 끝나는 시각 */
  periodEnd?: number;
  emergencyUntil?: number;
};

export type LockTarget =
  | { platform: 'ios'; selection: string | null } // FamilyActivitySelection 직렬화 값 (불투명)
  /** allExcept=true: packages는 잠그지 않을 앱 (나중에 설치한 앱도 잠김). false: packages는 잠글 앱 */
  | { platform: 'android'; mode: 'full' | 'apps'; allExcept: boolean; packages: string[] };

export type AppState = { version: 1; firstUseAt: number; lock: LockData; target: LockTarget };

export type EnforcementPlan = {
  target: LockTarget;
  /** 지금 이후에 끝나는 타이머들 중 가장 늦은 끝 */
  timerUntil: number | null;
  /** 아직 유효하거나 앞으로 유효해질 예약 (네이티브가 반복 일정으로 등록) */
  schedules: Schedule[];
  /** 진행 중인 긴급 해제 끝 */
  emergencyUntil: number | null;
};
