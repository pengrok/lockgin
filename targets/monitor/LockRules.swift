// 이 파일은 modules/lockgin-native/ios와 targets/monitor에 똑같이 있어야 한다 (__tests__/native/shared-swift.test.ts).
// JS src/domain의 getLockStatus·scheduleIntervals와 같은 규칙.
import Foundation

struct LGSchedule: Codable {
  var days: [Int] // 월=0 … 일=6
  var start: Int // 자정부터의 분
  var end: Int // end <= start면 자정을 넘긴다
  var activeFrom: String
  var activeUntil: String?
  var createdAt: Double?
}

struct LGTarget: Codable {
  var platform: String
  /** iOS: FamilyActivitySelection을 JSON으로 인코딩한 뒤 base64로 만든 문자열 */
  var selection: String?
}

struct LGPlan: Codable {
  var target: LGTarget
  var timerUntil: Double?
  var schedules: [LGSchedule]
  var emergencyUntil: Double?
}

enum LockRules {
  /** 기기 언어가 불교력·일본력이어도 JS와 같은 양력 날짜를 쓴다 */
  static var calendar: Calendar {
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = .current
    return cal
  }

  static func parse(_ json: String) -> LGPlan? {
    guard let data = json.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(LGPlan.self, from: data)
  }

  static func dateKey(_ date: Date, _ cal: Calendar) -> String {
    let c = cal.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
  }

  /** 월=0 … 일=6 */
  static func weekday(_ date: Date, _ cal: Calendar) -> Int {
    (cal.component(.weekday, from: date) + 5) % 7
  }

  private static func valid(_ s: LGSchedule, _ key: String) -> Bool {
    s.activeFrom <= key && (s.activeUntil == nil || key < s.activeUntil!)
  }

  /** now를 포함하는 예약 구간이 있는가 (어제 시작해 자정을 넘긴 것 포함). 시각은 epoch ms */
  static func inSchedule(_ schedules: [LGSchedule], _ nowMs: Double, _ cal: Calendar) -> Bool {
    let now = Date(timeIntervalSince1970: nowMs / 1000)
    let today = cal.startOfDay(for: now)
    for offset in [-1, 0] {
      guard let day = cal.date(byAdding: .day, value: offset, to: today) else { continue }
      let key = dateKey(day, cal)
      let wd = weekday(day, cal)
      let dayMs = day.timeIntervalSince1970 * 1000
      for s in schedules where valid(s, key) && s.days.contains(wd) {
        var start = dayMs + Double(s.start) * 60_000
        let end = dayMs + Double(s.end <= s.start ? s.end + 1440 : s.end) * 60_000
        if key == s.activeFrom, let created = s.createdAt { start = max(start, created) }
        if start <= nowMs && nowMs < end { return true }
      }
    }
    return false
  }

  static func inLockPeriod(_ plan: LGPlan, _ nowMs: Double, _ cal: Calendar) -> Bool {
    if let t = plan.timerUntil, nowMs < t { return true }
    return inSchedule(plan.schedules, nowMs, cal)
  }

  static func isEnforced(_ plan: LGPlan, _ nowMs: Double, _ cal: Calendar) -> Bool {
    guard inLockPeriod(plan, nowMs, cal) else { return false }
    if let e = plan.emergencyUntil, nowMs < e { return false }
    return true
  }

  /** 예약이 시작하거나 끝나는 하루 중 시각(분, 0..<1440). 깨우기 모니터를 이 시각마다 둔다 */
  static func boundaries(_ plan: LGPlan) -> [Int] {
    var set = Set<Int>()
    for s in plan.schedules {
      set.insert(s.start % 1440)
      set.insert(s.end % 1440)
    }
    return set.sorted()
  }
}
