# Lockgin 계획 1: 공통 앱 (규칙 · 저장 · 화면) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 잠금 규칙(타이머, 예약, 긴급 해제, 설정 변경 제한), 통계, 저장, 화면을 갖춘 Expo 앱을 만들고, 실제 잠금은 `LockEngine` 인터페이스 뒤의 가짜 구현(FakeEngine)으로 대신한다.

**Architecture:** 모든 규칙은 React Native를 import하지 않는 순수 TypeScript 함수(`src/domain/`)로 만들고 Jest로 테스트한다. 앱 상태는 하나의 `AppState` JSON으로 기기에 저장하고, 상태가 바뀔 때마다 `buildEnforcementPlan()`으로 만든 "집행 계획"을 `LockEngine.sync()`에 넘긴다. 계획 2(Android)와 계획 3(iOS)은 이 `LockEngine`을 네이티브로 구현한다.

**Tech Stack:** Expo (최신 안정 SDK, development build), TypeScript strict, expo-router, zustand, @react-native-async-storage/async-storage, Jest(jest-expo), @testing-library/react-native

**Spec:** `docs/superpowers/specs/2026-12-10-lockgin-design.md`

## Global Constraints

- 결제, 광고, 계정, 서버, 네트워크 호출 없음. 데이터는 기기 안에만 저장한다.
- 첫 버전 UI 문구는 한국어만.
- 긴급 해제: 하루 2회, 기본 5분. 횟수는 기기 로컬 시간 자정에 초기화. iOS는 계획 3 결과에 따라 15분이 될 수 있으므로 분 단위 값은 상수 하나로 두고 플랫폼별로 바꿀 수 있게 한다.
- 긴급 해제 말고 진행 중인 잠금을 끝내는 방법은 없다.
- 잠금 기간 중(긴급 해제 5분 동안 포함)에는 타이머, 예약, 잠금 대상, Android 잠금 모드를 바꿀 수 없다.
- 예약 수정·삭제는 다음 날(로컬 날짜)부터 적용, 예약 추가는 바로 적용.
- 통계는 오늘 / 이번 주(월요일 시작) / 누적 합계 세 숫자. 긴급 해제로 풀린 시간은 빼고, 겹치는 잠금은 한 번만 센다.
- 날짜 계산은 모두 기기 로컬 시간 기준. 날짜 키 형식은 `YYYY-MM-DD`.
- 타이머 길이: 최소 5분, 최대 1주일(10080분). 사용자 결정.

## Review Focus

1. **자정을 넘는 예약** (예: 22:00~02:00): 다음 날 01:00에도 잠겨 있어야 하고, 통계는 날짜별로 나뉘어 들어가야 한다. → Task 2, Task 4 테스트
2. **예약 직전 삭제** (20:59에 21:00 예약 삭제): 오늘 21:00에는 그대로 잠겨야 한다. → Task 2 테스트
3. **자정 직전 긴급 해제** (23:58 사용): 해제 창은 00:03까지 이어지지만, 다음 날 횟수는 2회로 초기화되어야 한다. → Task 3 테스트
4. **타이머와 예약이 겹칠 때**: 잠금 시간이 두 번 세지지 않아야 하고, 둘 중 늦게 끝나는 시각까지 잠겨야 한다. → Task 3, Task 4 테스트
5. **잠금 중 앱이 강제 종료된 뒤 다시 켜질 때**: 저장된 상태에서 잠금이 그대로 이어지고 설정 변경도 계속 막혀야 한다. → Task 5 테스트

---

## File Structure

```
app/                      expo-router 화면
  _layout.tsx
  index.tsx               홈: 상태, 타이머 시작, 긴급 해제, 통계
  schedules.tsx           예약 목록/추가/수정/삭제
  targets.tsx             잠금 대상 (Android 모드+앱 목록, iOS 선택 화면 버튼)
  onboarding.tsx          권한 안내 (Android 접근성 공개 안내 포함)
src/domain/               순수 규칙 (RN import 금지)
  types.ts                공통 타입
  time.ts                 날짜 키, 주 시작, 시각 파싱
  schedule.ts             예약 규칙과 발생 구간
  lock.ts                 잠금 상태, 타이머, 긴급 해제, 편집 가능 여부
  stats.ts                통계
  plan.ts                 집행 계획 생성
src/engine/
  LockEngine.ts           네이티브와의 연결 인터페이스
  FakeEngine.ts           개발·테스트용 구현
  index.ts                플랫폼별 엔진 선택 (지금은 FakeEngine)
src/state/
  storage.ts              AppState 저장/불러오기
  store.ts                zustand 스토어 + 액션
src/ui/
  AppList.tsx             Android 앱 목록(전체 선택/해제)
__tests__/                Jest 테스트 (파일 이름은 각 Task에)
```

---

### Task 1: 프로젝트 생성 + 시간 유틸

**Files:**
- Create: Expo 프로젝트 파일 일체, `src/domain/types.ts`, `src/domain/time.ts`
- Test: `__tests__/domain/time.test.ts`

**Interfaces:**
- Produces:
  - `type DateKey = string` (`YYYY-MM-DD`)
  - `type Minutes = number` (자정부터 분, 0~1440)
  - `dateKey(ts: number): DateKey`
  - `addDays(key: DateKey, n: number): DateKey`
  - `startOfDay(key: DateKey): number` (로컬 자정 epoch ms)
  - `startOfWeek(ts: number): number` (그 주 월요일 00:00)
  - `parseHHMM(s: string): Minutes` (`"24:00"` → 1440 허용)
  - `weekday(key: DateKey): number` (월=0 … 일=6)

- [ ] **Step 1: 프로젝트 생성.** 저장소 루트는 비어 있지 않으므로 스크래치 폴더에 `npx create-expo-app@latest lockgin --template blank-typescript --yes`로 만든 뒤 내용물을 저장소 루트로 옮긴다(`.git`, `docs/`, `.claude/`는 유지). `npx expo install expo-router zustand @react-native-async-storage/async-storage` 와 `npx expo install -- --save-dev jest-expo jest @types/jest @testing-library/react-native`. package.json에 `"test": "jest"`, `"jest": {"preset": "jest-expo"}`. expo-router 설정(`main: "expo-router/entry"`, app.json `scheme: "lockgin"`). tsconfig `strict: true`.
- [ ] **Step 2: 실패하는 테스트 작성** (`__tests__/domain/time.test.ts`, 테스트는 `process.env.TZ = 'Asia/Seoul'` 고정: jest 설정 `testEnvironmentOptions` 대신 package.json 스크립트 `"test": "TZ=Asia/Seoul jest"`)

```ts
const t = (s: string) => new Date(s).getTime(); // 로컬 시간 문자열
test('dateKey', () => expect(dateKey(t('2026-12-10T23:59:00'))).toBe('2026-12-10'));
test('addDays crosses month', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'));
test('startOfWeek is Monday', () => expect(startOfWeek(t('2026-12-13T10:00:00'))).toBe(t('2026-12-07T00:00:00')));
test('parseHHMM', () => { expect(parseHHMM('21:30')).toBe(1290); expect(parseHHMM('24:00')).toBe(1440); });
test('weekday Monday=0', () => expect(weekday('2026-12-07')).toBe(0));
```

- [ ] **Step 3:** `npm test -- time` → FAIL (모듈 없음)
- [ ] **Step 4:** `src/domain/time.ts` 구현 (Date 로컬 메서드 사용, 외부 날짜 라이브러리 없이)
- [ ] **Step 5:** `npm test -- time` → PASS, `npx tsc --noEmit` → 에러 없음
- [ ] **Step 6: Commit** `feat: scaffold Expo app and time utils`

---

### Task 2: 예약 규칙

**Files:**
- Create: `src/domain/schedule.ts`, `src/domain/types.ts`에 타입 추가
- Test: `__tests__/domain/schedule.test.ts`

**Interfaces:**
- Consumes: Task 1의 시간 유틸
- Produces:
  ```ts
  type Schedule = {
    id: string;
    days: number[];          // 월=0 … 일=6, 구간이 "시작하는" 요일
    start: Minutes; end: Minutes; // end <= start 이면 다음 날로 넘어감
    activeFrom: DateKey;     // 이 날짜에 시작하는 구간부터 유효
    activeUntil?: DateKey;   // 이 날짜에 시작하는 구간부터 무효 (exclusive)
  };
  type Interval = { start: number; end: number }; // epoch ms, [start, end)
  addSchedule(list: Schedule[], s: Omit<Schedule,'id'|'activeFrom'|'activeUntil'>, now: number, id: string): Schedule[]
  editSchedule(list: Schedule[], id: string, patch: Pick<Schedule,'days'|'start'|'end'>, now: number, newId: string): Schedule[]
  deleteSchedule(list: Schedule[], id: string, now: number): Schedule[]
  scheduleIntervals(list: Schedule[], from: number, to: number): Interval[] // 범위와 겹치는 발생 구간, 시작순
  visibleSchedules(list: Schedule[], now: number): Schedule[] // 화면에 보일 것: 오늘 이후 유효한 것
  ```
- `addSchedule`: `activeFrom = dateKey(now)`. `editSchedule`: 기존 것의 `activeUntil = 내일`, 새 것(`newId`, patch 적용)의 `activeFrom = 내일`. `deleteSchedule`: `activeUntil = 내일`. 이미 `activeFrom > 오늘`인(아직 시작 전) 예약을 수정·삭제하면 그 자리에서 바꾸거나 지운다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const now = t('2026-12-10T20:59:00'); // 목요일
const s = addSchedule([], { days: [0,1,2,3,4], start: parseHHMM('21:00'), end: parseHHMM('24:00') }, now, 'a');
test('added schedule applies today', () =>
  expect(scheduleIntervals(s, t('2026-12-10T00:00:00'), t('2026-12-11T00:00:00')))
    .toEqual([{ start: t('2026-12-10T21:00:00'), end: t('2026-12-11T00:00:00') }]));
test('delete right before start still locks today, not tomorrow', () => {
  const d = deleteSchedule(s, 'a', now);
  expect(scheduleIntervals(d, t('2026-12-10T00:00:00'), t('2026-12-12T00:00:00'))).toHaveLength(1);
});
test('edit applies from tomorrow', () => {
  const e = editSchedule(s, 'a', { days: [0,1,2,3,4], start: parseHHMM('22:00'), end: parseHHMM('24:00') }, now, 'b');
  const iv = scheduleIntervals(e, t('2026-12-10T00:00:00'), t('2026-12-12T00:00:00'));
  expect(iv.map(i => new Date(i.start).getHours())).toEqual([21, 22]);
});
test('overnight schedule still active after midnight', () => {
  const o = addSchedule([], { days: [3], start: parseHHMM('22:00'), end: parseHHMM('02:00') }, now, 'o');
  expect(scheduleIntervals(o, t('2026-12-11T01:00:00'), t('2026-12-11T01:00:01')))
    .toEqual([{ start: t('2026-12-10T22:00:00'), end: t('2026-12-11T02:00:00') }]);
});
test('weekday filter', () =>
  expect(scheduleIntervals(s, t('2026-12-12T00:00:00'), t('2026-12-14T00:00:00'))).toEqual([])); // 토·일
```

- [ ] **Step 2:** `npm test -- schedule` → FAIL
- [ ] **Step 3:** `src/domain/schedule.ts` 구현. `scheduleIntervals`는 `from` 하루 전 날짜부터 `to` 날짜까지 날짜 키를 돌며, 그 날짜가 `activeFrom <= key < activeUntil`이고 요일이 맞으면 `[startOfDay+start, startOfDay+(end<=start? end+1440 : end)]` 구간을 만든다(분→ms). 범위와 겹치는 것만 반환.
- [ ] **Step 4:** `npm test -- schedule` → PASS
- [ ] **Step 5: Commit** `feat: schedule rules with next-day edits`

---

### Task 3: 잠금 상태 · 타이머 · 긴급 해제 · 편집 가능 여부

**Files:**
- Create: `src/domain/lock.ts`, `types.ts`에 타입 추가
- Test: `__tests__/domain/lock.test.ts`

**Interfaces:**
- Consumes: `Schedule`, `Interval`, `scheduleIntervals`, `dateKey`
- Produces:
  ```ts
  const EMERGENCY_PER_DAY = 2;
  type EmergencyConfig = { minutes: number }; // 기본 { minutes: 5 }
  type LockData = { timers: Interval[]; schedules: Schedule[]; emergencies: Interval[] };
  type LockStatus = {
    inLockPeriod: boolean;     // 타이머나 예약 구간 안 (긴급 해제 중에도 true)
    enforced: boolean;         // 실제로 막고 있는지 (긴급 해제 중이면 false)
    periodEnd?: number;        // 이어지는 잠금 구간들이 끝나는 시각
    emergencyUntil?: number;
  };
  getLockStatus(d: LockData, now: number): LockStatus
  startTimer(d: LockData, minutes: number, now: number): LockData  // 5~10080분(1주일) 밖이면 throw RangeError
  emergenciesLeft(d: LockData, now: number): number                  // 오늘 날짜 키로 시작한 긴급 해제 수 기준
  useEmergency(d: LockData, now: number, cfg: EmergencyConfig): LockData // enforced 아니거나 남은 횟수 0이면 throw
  canEditLockSettings(d: LockData, now: number): boolean             // !inLockPeriod
  ```
- `periodEnd`: 지금을 포함하는 타이머·예약 구간들을, 끝과 시작이 맞닿거나 겹치는 것끼리 이어 붙였을 때의 끝.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
const cfg = { minutes: 5 };
const empty: LockData = { timers: [], schedules: [], emergencies: [] };
const now = t('2026-12-10T10:00:00');
test('timer locks until end', () => {
  const d = startTimer({ timers: [], schedules: [], emergencies: [] }, 60, now);
  expect(getLockStatus(d, now + 1)).toMatchObject({ inLockPeriod: true, enforced: true, periodEnd: now + 3600_000 });
});
test('timer range', () => {
  expect(() => startTimer(empty, 4, now)).toThrow(RangeError);
  expect(() => startTimer(empty, 10081, now)).toThrow(RangeError);
  expect(() => startTimer(empty, 10080, now)).not.toThrow();
});
test('emergency unlocks for 5 minutes then relocks', () => {
  const d = useEmergency(startTimer(empty, 60, now), now, cfg);
  expect(getLockStatus(d, now + 1).enforced).toBe(false);
  expect(getLockStatus(d, now + 5 * 60_000).enforced).toBe(true);
});
test('only 2 emergencies per day, reset at midnight', () => {
  const late = t('2026-12-10T23:58:00');
  let d = startTimer(empty, 720, late - 60 * 60_000);
  d = useEmergency(d, late - 30 * 60_000, cfg);
  d = useEmergency(d, late, cfg);                       // 00:03까지 해제
  expect(() => useEmergency(d, late + 60_000, cfg)).toThrow();
  expect(emergenciesLeft(d, t('2026-12-11T00:10:00'))).toBe(2);
});
test('settings locked during lock and during emergency window', () => {
  const d = useEmergency(startTimer(empty, 60, now), now, cfg);
  expect(canEditLockSettings(d, now + 1)).toBe(false);
  expect(canEditLockSettings(d, now + 3600_000)).toBe(true);
});
test('overlapping timer and schedule end at the later one', () => {
  const sch = addSchedule([], { days: [3], start: parseHHMM('10:30'), end: parseHHMM('12:00') }, now, 's');
  const d = startTimer({ timers: [], schedules: sch, emergencies: [] }, 60, now);
  expect(getLockStatus(d, now + 1).periodEnd).toBe(t('2026-12-10T12:00:00'));
});
```

- [ ] **Step 2:** `npm test -- lock` → FAIL
- [ ] **Step 3:** `src/domain/lock.ts` 구현
- [ ] **Step 4:** `npm test -- lock` → PASS
- [ ] **Step 5: Commit** `feat: lock status, timer, emergency unlock`

---

### Task 4: 통계

**Files:**
- Create: `src/domain/stats.ts`
- Test: `__tests__/domain/stats.test.ts`

**Interfaces:**
- Consumes: `LockData`, `scheduleIntervals`, `startOfDay`, `startOfWeek`
- Produces:
  ```ts
  type Stats = { todayMs: number; weekMs: number; totalMs: number };
  computeStats(d: LockData, firstUseAt: number, now: number): Stats
  ```
- 계산: `[firstUseAt, now)` 범위의 타이머 구간 + 예약 구간을 합집합으로 만든 뒤 긴급 해제 구간을 빼고, 각 범위(오늘 0시~now, 이번 주 월요일 0시~now, 전체)와 겹치는 길이를 더한다. 예약은 정의에서 계산한 구간을 실제 잠금으로 본다(설계: OS 사용 데이터 미사용).

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
test('overlap counted once, emergency subtracted', () => {
  const now = t('2026-12-10T12:00:00');
  const sch = addSchedule([], { days: [3], start: parseHHMM('10:30'), end: parseHHMM('11:30') }, t('2026-12-10T08:00:00'), 's');
  let d: LockData = { timers: [{ start: t('2026-12-10T10:00:00'), end: t('2026-12-10T11:00:00') }], schedules: sch,
    emergencies: [{ start: t('2026-12-10T10:10:00'), end: t('2026-12-10T10:15:00') }] };
  expect(computeStats(d, t('2026-12-10T08:00:00'), now).todayMs).toBe(85 * 60_000); // 90분 - 5분
});
test('overnight schedule splits across days', () => {
  const sch = addSchedule([], { days: [3], start: parseHHMM('22:00'), end: parseHHMM('02:00') }, t('2026-12-10T08:00:00'), 'o');
  const s = computeStats({ timers: [], schedules: sch, emergencies: [] }, t('2026-12-10T08:00:00'), t('2026-12-11T03:00:00'));
  expect(s.todayMs).toBe(2 * 3600_000);
  expect(s.totalMs).toBe(4 * 3600_000);
});
test('week starts Monday', () => { /* 일요일 타이머 1시간 + 월요일 타이머 1시간, 월요일 now → weekMs = 1시간, totalMs = 2시간 */ });
test('future part of running lock not counted', () => { /* 10:00~11:00 타이머, now 10:20 → todayMs = 20분 */ });
```

- [ ] **Step 2:** `npm test -- stats` → FAIL
- [ ] **Step 3:** `src/domain/stats.ts` 구현 (구간 합집합/차집합 도우미는 이 파일 안에)
- [ ] **Step 4:** `npm test -- stats` → PASS
- [ ] **Step 5: Commit** `feat: lock time stats`

---

### Task 5: 저장 + 스토어

**Files:**
- Create: `src/state/storage.ts`, `src/state/store.ts`
- Test: `__tests__/state/store.test.ts`

**Interfaces:**
- Consumes: Task 2~4 함수, `LockEngine`(Task 6에서 만든다 — 이 Task에서는 `sync`를 받는 콜백 자리만 둔다)
- Produces:
  ```ts
  type LockTarget =
    | { platform: 'ios'; selection: string | null }            // FamilyActivitySelection 직렬화 값 (불투명)
    | { platform: 'android'; mode: 'full' | 'apps'; packages: string[] };
  type AppState = { version: 1; firstUseAt: number; lock: LockData; target: LockTarget };
  loadState(): Promise<AppState | null>; saveState(s: AppState): Promise<void>  // AsyncStorage 키 'lockgin/state'
  useLockStore: zustand 스토어. 상태 { app: AppState; hydrated: boolean }, 액션:
    hydrate(now?: number): Promise<void>       // 없으면 초기 상태 생성(firstUseAt = now)
    startTimer(minutes: number): void
    useEmergency(): void
    addSchedule / editSchedule / deleteSchedule(...)  // Task 2와 같은 인자, now와 id는 스토어가 채움
    setTarget(t: LockTarget): void
  모든 액션은 변경 후 saveState + onChange(app) 호출. 
  편집 액션(addSchedule, editSchedule, deleteSchedule, setTarget 모두)은 canEditLockSettings가 false면 throw new LockedError().
  startTimer는 잠금 중에도 허용(잠금을 늘리는 방향).
  ```
- 시간과 id는 주입 가능하게: `createLockStore({ now: () => number, newId: () => string, onChange: (s: AppState) => void })`가 스토어를 만들고, `useLockStore`는 기본값(`Date.now`, 랜덤 id, Task 6 엔진 sync)으로 만든 인스턴스.

- [ ] **Step 1: 실패하는 테스트 작성** (AsyncStorage는 공식 jest mock 사용: `jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))`)

```ts
test('lock survives restart and still blocks edits', async () => {
  let clock = t('2026-12-10T10:00:00');
  const a = createLockStore({ now: () => clock, newId: () => 'x', onChange: () => {} });
  await a.getState().hydrate(); a.getState().startTimer(60);
  const b = createLockStore({ now: () => clock + 60_000, newId: () => 'y', onChange: () => {} });
  await b.getState().hydrate();
  expect(getLockStatus(b.getState().app.lock, clock + 60_000).enforced).toBe(true);
  expect(() => b.getState().setTarget({ platform: 'android', mode: 'full', packages: [] })).toThrow(LockedError);
});
test('onChange called with new state after each action', async () => { /* startTimer 후 onChange 1회, 인자에 타이머 포함 */ });
test('fresh install sets firstUseAt', async () => { /* hydrate 후 firstUseAt === now() */ });
```

- [ ] **Step 2:** `npm test -- store` → FAIL
- [ ] **Step 3:** `storage.ts`, `store.ts` 구현
- [ ] **Step 4:** `npm test -- store` → PASS
- [ ] **Step 5: Commit** `feat: persisted lock store`

---

### Task 6: LockEngine 인터페이스 · 집행 계획 · FakeEngine

**Files:**
- Create: `src/engine/LockEngine.ts`, `src/engine/FakeEngine.ts`, `src/engine/index.ts`, `src/domain/plan.ts`
- Modify: `src/state/store.ts` (기본 `onChange`가 `engine.sync(buildEnforcementPlan(app, now))` 호출)
- Test: `__tests__/domain/plan.test.ts`

**Interfaces:**
- Consumes: `AppState`, `getLockStatus`, `Schedule`
- Produces (계획 2·3이 이것을 구현한다):
  ```ts
  type EnforcementPlan = {
    target: LockTarget;
    timerUntil: number | null;        // 지금 이후에 끝나는 타이머들 중 가장 늦은 끝, 없으면 null
    schedules: Schedule[];            // activeUntil이 오늘 이후인 예약 (미래 시작분 포함) — 네이티브가 반복 일정으로 등록
    emergencyUntil: number | null;    // 진행 중인 긴급 해제 끝, 없으면 null
  };
  buildEnforcementPlan(s: AppState, now: number): EnforcementPlan
  type PermissionStatus = { granted: boolean; missing: ('screenTime' | 'accessibility' | 'deviceAdmin' | 'overlay')[] };
  interface LockEngine {
    platform: 'ios' | 'android' | 'fake';
    getPermissionStatus(): Promise<PermissionStatus>;
    requestPermission(p: PermissionStatus['missing'][number]): Promise<void>; // 시스템 화면/요청 열기
    sync(plan: EnforcementPlan): Promise<void>;     // 네이티브가 앱이 꺼져 있어도 이 계획대로 막음
    pickIosApps?(current: string | null): Promise<string | null>; // iOS: Apple 선택 화면, 취소 시 current
    listAndroidApps?(): Promise<{ packageName: string; label: string }[]>; // 런처 앱, Lockgin 자신 제외
  }
  ```
- `FakeEngine`: 권한 모두 granted, `sync`는 마지막 plan을 `lastPlan`에 보관, `listAndroidApps`는 고정 목록 5개, `pickIosApps`는 `'fake-selection'` 반환. `src/engine/index.ts`의 `getEngine()`은 지금은 항상 FakeEngine(계획 2·3에서 교체).

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
test('plan includes future-effective schedules and drops expired ones', () => { /* 수정된 예약: 옛것(activeUntil=내일)과 새것(activeFrom=내일) 둘 다 포함, activeUntil=오늘인 것은 제외 */ });
test('timerUntil null when no running timer', () => { /* 끝난 타이머만 → null */ });
test('emergencyUntil set only during emergency', () => { /* 긴급 해제 직후 → until, 5분 뒤 → null */ });
test('store calls engine.sync on change', async () => { /* createLockStore onChange에 FakeEngine.sync 연결, startTimer 후 lastPlan.timerUntil 확인 */ });
```

- [ ] **Step 2:** `npm test -- plan` → FAIL
- [ ] **Step 3:** 구현
- [ ] **Step 4:** `npm test` (전체) → PASS, `npx tsc --noEmit` → 에러 없음
- [ ] **Step 5: Commit** `feat: LockEngine interface and enforcement plan`

---

### Task 7: 홈 화면

**Files:**
- Create: `app/_layout.tsx`, `app/index.tsx`
- Test: `__tests__/ui/home.test.tsx`

**Interfaces:**
- Consumes: `useLockStore`, `getLockStatus`, `emergenciesLeft`, `computeStats`
- 화면 내용: 상태 문구("잠금 중 · 21:00까지" / "잠금 해제됨" / "긴급 해제 중 · 4분 남음"), 타이머 시작(30분·1시간·2시간 버튼 + 직접 입력: 일·시간·분, 5분~7일), 긴급 해제 버튼("긴급 해제 (오늘 N회 남음)", 잠금 중이 아니거나 0회면 비활성), 통계 3개("오늘", "이번 주", "누적" — `H시간 M분`), 예약·잠금 대상 화면으로 가는 링크(잠금 중엔 "잠금 중에는 바꿀 수 없어요" 안내). 상태는 1초마다 다시 계산. 처음 실행이거나 권한이 빠져 있으면 `/onboarding`으로 이동.

- [ ] **Step 1: 실패하는 테스트 작성** (@testing-library/react-native, 스토어는 테스트용 인스턴스 주입)

```tsx
test('starting a 1h timer shows locked status and enables emergency button', async () => { /* "1시간" 누름 → "잠금 중" 텍스트, "긴급 해제 (오늘 2회 남음)" 활성 */ });
test('emergency button disabled when not locked', () => { /* 비활성 확인 */ });
test('stats render in hours and minutes', () => { /* 85분 → "1시간 25분" */ });
```

- [ ] **Step 2:** `npm test -- home` → FAIL
- [ ] **Step 3:** 구현
- [ ] **Step 4:** `npm test -- home` → PASS
- [ ] **Step 5: Commit** `feat: home screen`

---

### Task 8: 예약 화면

**Files:**
- Create: `app/schedules.tsx`
- Test: `__tests__/ui/schedules.test.tsx`

**Interfaces:**
- Consumes: `visibleSchedules`, 스토어의 예약 액션, `canEditLockSettings`
- 화면: 예약 목록(요일, 시작~끝, 다음 날부터 바뀌는 것은 "내일부터 적용" 표시), 추가/수정 폼(요일 토글 월~일, 시작·끝 시각), 삭제. 수정·삭제 확인 문구: "변경은 내일부터 적용돼요". 잠금 중에는 모든 편집 컨트롤 비활성 + "잠금 중에는 바꿀 수 없어요".

- [ ] **Step 1: 실패하는 테스트** — `test('delete shows next-day notice and keeps today's schedule listed')`, `test('controls disabled during lock')`
- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3:** 구현
- [ ] **Step 4:** PASS 확인
- [ ] **Step 5: Commit** `feat: schedules screen`

---

### Task 9: 잠금 대상 화면 + 권한 안내 화면

**Files:**
- Create: `app/targets.tsx`, `src/ui/AppList.tsx`, `app/onboarding.tsx`
- Test: `__tests__/ui/applist.test.tsx`, `__tests__/ui/onboarding.test.tsx`

**Interfaces:**
- Consumes: `getEngine()`, `setTarget`, `canEditLockSettings`
- `AppList` props: `{ apps: {packageName: string; label: string}[]; selected: string[]; onChange(selected: string[]): void; disabled: boolean }`. 맨 위 "전체 선택" 체크박스(모두 선택돼 있으면 체크 상태, 누르면 전체 선택/전체 해제), 각 앱 체크박스.
- `targets.tsx`: Android면 모드 선택("폰 전체 잠금" / "선택한 앱만 잠금") + 선택 앱 모드일 때 `AppList`. iOS면 "잠글 앱 고르기" 버튼 → `engine.pickIosApps`. 잠금 중 비활성.
- `onboarding.tsx`: `getPermissionStatus().missing` 각각에 대해 설명 + "허용하러 가기" 버튼(`requestPermission`). Android 접근성 항목은 **다른 안내와 분리된 별도 화면 단계**로, 아래 문구를 그대로 쓰고 "동의하고 계속" 버튼을 누른 뒤에만 `requestPermission('accessibility')`를 호출한다:
  > Lockgin은 잠금 시간 동안 사용자가 고른 앱이 열리는 것을 막기 위해 접근성 서비스를 사용해요. 이 서비스로 지금 화면에 열린 앱이 무엇인지만 확인하고, 잠긴 앱이면 잠금 화면으로 돌려보내요. 화면 내용, 입력한 글자, 개인정보는 읽거나 저장하거나 보내지 않아요.
  
  기기 관리자 항목 설명: "잠금 중에 Lockgin이 삭제되지 않도록 기기 관리자 권한을 사용해요."

- [ ] **Step 1: 실패하는 테스트**

```tsx
test('select all checks every app, then unchecking one leaves the rest', () => { /* 5개 → 전체 선택 → 하나 해제 → onChange에 4개 */ });
test('select all toggles off when all selected', () => { /* 전체 선택 상태에서 누르면 [] */ });
test('accessibility permission requested only after consent', () => { /* "동의하고 계속" 전에는 requestPermission 호출 0회 */ });
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3:** 구현
- [ ] **Step 4:** `npm test` 전체 PASS, `npx tsc --noEmit` 에러 없음, `npx expo export --platform android` 성공(번들 생성 확인)
- [ ] **Step 5: Commit** `feat: targets and onboarding screens`

---

## 이 계획 다음

- **계획 2 (Android 네이티브):** Expo 모듈(Kotlin)로 `LockEngine` 구현 — 접근성 서비스(앱 감지·차단만), 전체 잠금 화면, 기기 관리자 권한(삭제 방지), 예약 실행과 재부팅 후 복구.
- **계획 3 (iOS 네이티브):** 1주일짜리 타이머가 DeviceActivity 구간 하나로 등록되는지 확인하고, 안 되면 하루 단위로 나눠 등록한다. FamilyControls(individual) + ManagedSettings + DeviceActivity로 `LockEngine` 구현. **첫 작업은 긴급 해제 재잠금 방법 A를 실제 아이폰에서 확인하는 스파이크**이고, 실패하면 `EmergencyConfig.minutes`를 iOS에서 15로 바꾼다.
- **사용자가 지금 시작할 일:** Apple 개발자 계정 가입과 Family Controls (Distribution) 권한 신청 (승인에 몇 주 걸릴 수 있음), Google Play 개발자 계정 가입과 비공개 테스트에 참여할 테스터 12명 모으기.
