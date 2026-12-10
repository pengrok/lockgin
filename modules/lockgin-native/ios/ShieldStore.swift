// 이 파일은 modules/lockgin-native/ios와 targets/monitor에 똑같이 있어야 한다 (__tests__/native/shared-swift.test.ts).
import FamilyControls
import Foundation
import ManagedSettings

/** App Group에 저장된 계획을 읽어 지금 막아야 하면 차단·삭제 금지를 켜고, 아니면 끈다 */
enum ShieldStore {
  static let appGroup = "group.com.lockgin.app"
  private static let planKey = "plan"
  static let store = ManagedSettingsStore(named: ManagedSettingsStore.Name("lockgin"))

  static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

  static func savePlan(_ json: String) {
    defaults?.set(json, forKey: planKey)
  }

  static func loadPlan() -> LGPlan? {
    guard let json = defaults?.string(forKey: planKey) else { return nil }
    return LockRules.parse(json)
  }

  static func decodeSelection(_ base64: String?) -> FamilyActivitySelection? {
    guard let base64, let data = Data(base64Encoded: base64) else { return nil }
    return try? JSONDecoder().decode(FamilyActivitySelection.self, from: data)
  }

  static func encodeSelection(_ selection: FamilyActivitySelection) -> String? {
    guard let data = try? JSONEncoder().encode(selection) else { return nil }
    return data.base64EncodedString()
  }

  /** now: 확장 기능이 경계 직전에 깨어나도 맞게 계산하도록 몇 초 앞을 넘길 수 있다 */
  static func apply(now: Date = Date()) {
    guard let plan = loadPlan() else {
      store.clearAllSettings()
      return
    }
    let nowMs = now.timeIntervalSince1970 * 1000
    let cal = LockRules.calendar

    // 긴급 해제 중에도 잠금 구간이면 삭제는 계속 막는다
    store.application.denyAppRemoval = LockRules.inLockPeriod(plan, nowMs, cal) ? true : nil

    if LockRules.isEnforced(plan, nowMs, cal), let sel = decodeSelection(plan.target.selection) {
      store.shield.applications = sel.applicationTokens.isEmpty ? nil : sel.applicationTokens
      store.shield.applicationCategories = sel.categoryTokens.isEmpty ? nil : .specific(sel.categoryTokens)
      store.shield.webDomains = sel.webDomainTokens.isEmpty ? nil : sel.webDomainTokens
      store.shield.webDomainCategories = sel.categoryTokens.isEmpty ? nil : .specific(sel.categoryTokens)
    } else {
      store.shield.applications = nil
      store.shield.applicationCategories = nil
      store.shield.webDomains = nil
      store.shield.webDomainCategories = nil
    }
  }
}
