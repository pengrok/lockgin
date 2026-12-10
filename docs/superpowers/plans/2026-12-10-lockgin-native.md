# Lockgin 계획 2·3: Android · iOS 실제 잠금 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 계획 1의 `LockEngine`을 Android(Kotlin)와 iOS(Swift) 네이티브로 구현해, 앱이 꺼져 있어도 집행 계획(`EnforcementPlan`)대로 앱을 실제로 막는다.

**Architecture:** 두 플랫폼 모두 같은 모델을 쓴다. JS는 상태가 바뀔 때마다 집행 계획 JSON을 네이티브에 넘기고, 네이티브는 이를 저장한 뒤 "지금 막아야 하나"를 **스스로 계산**한다(JS `getLockStatus`와 같은 규칙의 작은 포팅). Android는 접근성 서비스가 화면이 바뀔 때와 5초마다 계산해 잠긴 앱 위에 잠금 화면을 띄운다. iOS는 DeviceActivity 모니터를 "깨우는 시계"로만 쓰고, 깨어날 때마다 확장 기능이 계산해 ManagedSettings 차단과 삭제 금지를 켜고 끈다. 그래서 타이머·예약·긴급 해제가 겹쳐도 무조건 풀리는 일이 없다.

**Tech Stack:** Expo 로컬 모듈(`modules/lockgin-native`, Kotlin + Swift), @bacons/apple-targets(iOS 확장 타깃), expo-build-properties, JUnit(Kotlin 규칙 테스트), Jest

**Spec:** `docs/superpowers/specs/2026-12-10-lockgin-design.md` · 이전 계획: `docs/superpowers/plans/2026-12-10-lockgin-core.md`

## Global Constraints

- Android: 접근성 서비스는 **잠긴 앱 감지와 잠금 화면 띄우기에만** 쓴다. 설정 화면, 접근성 설정, 기기 관리자 화면, 앱 정보 화면을 막지 않는다. 설정 앱(`com.android.settings`)은 어떤 모드에서도 막지 않는다.
- Android: 앱 삭제는 기기 관리자 권한(정책 없음)으로만 막는다. `QUERY_ALL_PACKAGES`는 쓰지 않고 런처 인텐트 `<queries>`만 쓴다. 다른 앱 위에 표시(overlay) 권한은 쓰지 않는다.
- Android 전체 잠금: 전화(기본 전화 앱, 통화·긴급 화면), 시스템 UI, 키보드, 설정, Lockgin 자신은 항상 허용. 홈 화면(런처)은 막는다.
- iOS: FamilyControls individual 인증, Apple 선택 화면 그대로, 잠금 중 `application.denyAppRemoval = true`.
- iOS 긴급 해제 다시 잠그기: 방법 A(구간 "끝−15분 ~ 끝", `intervalDidEnd`에서 다시 계산). 실제 기기 확인 전까지 5분 유지.
- 네이티브 규칙은 JS 규칙과 결과가 같아야 한다: 자정 넘는 예약, `activeFrom`/`activeUntil`, `createdAt` 자르기, 긴급 해제 중 해제.
- `android/`, `ios/` 폴더는 만들거나 고치지 않는다(CNG). 네이티브 설정은 모듈 매니페스트, `app.json`, 설정 플러그인, `targets/`로만 한다.
- 번들 ID는 임시로 `com.lockgin.app`, App Group은 `group.com.lockgin.app`. 사용자가 자기 Apple/Google 계정에 맞게 바꿔야 한다.

## Review Focus

1. **타이머가 예약 중간에 끝날 때**: 예약이 아직 진행 중이면 계속 막혀야 한다 → Task 11 JUnit, iOS는 같은 규칙 포팅
2. **긴급 해제 5분 중 잠금 구간이 끝날 때**: 5분 뒤 다시 잠그지 않아야 한다 → Task 11 JUnit
3. **"전체 선택" 뒤 새로 설치한 앱**: 잠겨야 한다 (전부 잠그고 몇 개만 빼기) → Task 10, Task 11
4. **전체 잠금 중 전화가 올 때·긴급 전화**: 막히지 않아야 한다 → Task 11 JUnit(허용 목록)
5. **재부팅 후**: Android는 접근성 서비스가 자동으로 다시 켜지고 저장된 계획으로 막는다, iOS는 모니터가 유지된다 → 실기기 확인 항목

---

### Task 10: JS 쪽 준비 (전체 선택 의미 변경, 앱 복귀 시 다시 동기화)

**Files:** Modify `src/domain/types.ts`, `src/ui/AppList.tsx`, `src/screens/TargetsScreen.tsx`, `src/state/store.ts`(기본 대상), `src/app/_layout.tsx` · Test `__tests__/ui/applist.test.tsx`, `__tests__/ui/targets.test.tsx`

**Interfaces:**
- `LockTarget` Android 쪽을 `{ platform: 'android'; mode: 'full' | 'apps'; allExcept: boolean; packages: string[] }`로 바꾼다. `allExcept=true`이면 `packages`는 **잠그지 않을 앱**, false이면 **잠글 앱**. 저장된 옛 상태(allExcept 없음)는 false로 읽는다.
- `AppList` props: `{ apps; value: { allExcept: boolean; packages: string[] }; onChange(v): void; disabled }`. 체크 표시 = `allExcept ? !packages.includes(p) : packages.includes(p)`. "전체 선택" 누르면 `{allExcept:true, packages:[]}`, 모두 체크된 상태에서 누르면 `{allExcept:false, packages:[]}`.
- `_layout.tsx`: 앱이 다시 활성화되면(`AppState` 'active') 현재 상태로 `engine.sync` 다시 호출.

- [ ] 테스트 수정·추가(전체 선택 후 목록에 없는 새 앱도 잠김 = `allExcept:true` 저장 확인, 하나 해제 시 그 앱만 `packages`에 들어감) → FAIL 확인 → 구현 → PASS → 커밋 `feat: all-except app selection`

### Task 11: Android 네이티브 모듈

**Files:** Create `modules/lockgin-native/{expo-module.config.json,index.ts,src/LockginNative.ts}`, `modules/lockgin-native/android/build.gradle`, `.../android/src/main/AndroidManifest.xml`, `.../android/src/main/res/xml/{lockgin_accessibility.xml,lockgin_device_admin.xml}`, `.../android/src/main/res/values/strings.xml`, `.../android/src/main/java/expo/modules/lockginnative/{LockRules.kt,LockginNativeModule.kt,LockAccessibilityService.kt,LockActivity.kt,LockDeviceAdminReceiver.kt}` · Test `.../android/src/test/java/expo/modules/lockginnative/LockRulesTest.kt`

**Interfaces (JS):** `requireNativeModule('LockginNative')`
- `sync(planJson: string): Promise<void>` — 계획 저장 후 즉시 다시 계산
- `getPermissionStatus(): { accessibility: boolean; deviceAdmin: boolean }`
- `requestPermission(name: 'accessibility' | 'deviceAdmin'): Promise<void>` — 접근성 설정 화면 / 기기 관리자 추가 화면 열기
- `listApps(): Promise<{ packageName: string; label: string }[]>` — 런처 앱, 자기 자신 제외, 라벨순

**LockRules.kt (순수 Kotlin, JUnit):**
- `fun isEnforced(plan: Plan, now: Long, zone: ZoneId): Boolean`
- `fun shouldBlock(plan: Plan, pkg: String, now: Long, zone: ZoneId, alwaysAllowed: Set<String>, launchers: Set<String>): Boolean`
- `fun parsePlan(json: String): Plan`

- [ ] JUnit 작성: 타이머, 자정 넘는 예약(다음 날 01:00 잠김), activeUntil 다음 날 무효, createdAt 이전 안 잠김, 긴급 해제 중 해제·끝나면 다시 잠김, 긴급 해제 중 잠금 구간 끝나면 계속 해제, 전체 모드에서 전화·설정·자기 자신 허용·런처 차단, apps 모드 allExcept에서 목록 밖 새 앱 차단 → 실행해 FAIL
- [ ] 규칙·서비스·액티비티·리시버·모듈 구현 → JUnit PASS
- [ ] 커밋 `feat: android native lock engine`

### Task 12: iOS 네이티브 모듈 + 확장 기능

**Files:** Create `modules/lockgin-native/ios/{LockginNative.podspec,LockginNativeModule.swift,LockRules.swift,ShieldStore.swift,PickerController.swift}`, `targets/monitor/{expo-target.config.js,DeviceActivityMonitorExtension.swift,LockRules.swift,ShieldStore.swift}`, `targets/shield/{expo-target.config.js,ShieldConfigurationExtension.swift}` · Test `__tests__/native/shared-swift.test.ts`(모듈과 확장의 `LockRules.swift`, `ShieldStore.swift`가 같은 내용인지)

**Interfaces (JS):** 같은 `LockginNative` 모듈
- `sync(planJson)`: App Group 기본값에 계획 저장 → 즉시 계산·적용 → 깨우기 모니터 다시 등록
- `getPermissionStatus(): { screenTime: boolean }`
- `requestPermission('screenTime')`: `AuthorizationCenter.shared.requestAuthorization(for: .individual)`
- `pickApps(current: string | null): Promise<string | null>`: Apple `FamilyActivityPicker` 시트, 완료 시 선택을 JSON→base64 문자열로, 취소 시 `current`

**깨우기 모니터** (최대 20개): `timer`(끝−15분~끝), `emergency`(끝−15분~끝), 예약 경계 시각마다 하나(`b-HHMM`, 매일 반복, 자정을 넘지 않는 15분 구간). 경계가 18개를 넘으면 앞에서부터 18개만 등록하고 `sync`가 경고를 반환하지 않는다(내 판단: 한 사람이 그만큼 예약을 만들 일은 드물다).

- [ ] 공유 파일 동일성 테스트 작성 → FAIL(파일 없음) → Swift 구현 → PASS → 커밋 `feat: ios native lock engine`

### Task 13: 엔진 연결 + 설정

**Files:** Create `src/engine/NativeEngine.ts` · Modify `src/engine/index.ts`, `app.json`, `package.json` · Test `__tests__/engine/native.test.ts`

**Interfaces:** `NativeEngine implements LockEngine` — `platform`은 `Platform.OS`; Android `missing`은 `accessibility`, `deviceAdmin` 중 꺼진 것, iOS는 `screenTime`; `sync(plan)`은 `JSON.stringify(plan)`을 넘김; Android는 `listAndroidApps = listApps`, iOS는 `pickIosApps = pickApps`. `getEngine()`은 네이티브 모듈이 있으면 `NativeEngine`, 없으면(Jest, 웹) `FakeEngine`.
`app.json`: `ios.bundleIdentifier`, `android.package` = `com.lockgin.app`; `ios.entitlements`에 `com.apple.developer.family-controls: true`, App Group; 플러그인 `@bacons/apple-targets`, `expo-build-properties`(iOS 16.0).

- [ ] 모킹한 네이티브 모듈로 missing 계산·sync 직렬화 테스트 → FAIL → 구현 → PASS → 커밋 `feat: wire native engine`

### Task 14: Android 빌드 검증

- [ ] `npx expo prebuild --platform android --no-install` (생성물은 커밋하지 않음, .gitignore에 `/android` 추가) → `cd android && ./gradlew :lockgin-native:testDebugUnitTest assembleDebug` 성공 → 디버그 APK 경로 기록 → 커밋
