import DeviceActivity
import Foundation

/**
 DeviceActivity 모니터를 "깨우는 시계"로만 쓴다. 모니터가 시작·끝날 때 확장 기능이 ShieldStore.apply()로 다시 계산한다.
 Apple은 모니터 구간을 최소 15분으로 요구하므로, 정해진 시각 t에 깨우려면 구간을 [t-15분, t]로 잡고 끝나는 순간을 쓴다(방법 A).
 */
enum WakeScheduler {
  private static let center = DeviceActivityCenter()
  private static let window: TimeInterval = 15 * 60
  private static let maxBoundaries = 18 // 타이머·긴급 해제 2개 + 예약 경계 18개 = Apple 한도 20개

  static func reschedule(_ plan: LGPlan?, now: Date = Date()) {
    center.stopMonitoring()
    guard let plan else { return }
    let cal = LockRules.calendar

    if let t = plan.timerUntil, t > now.timeIntervalSince1970 * 1000 {
      once("timer", endingAt: Date(timeIntervalSince1970: t / 1000), cal)
    }
    if let e = plan.emergencyUntil, e > now.timeIntervalSince1970 * 1000 {
      once("emergency", endingAt: Date(timeIntervalSince1970: e / 1000), cal)
    }
    for b in LockRules.boundaries(plan).prefix(maxBoundaries) {
      daily(at: b)
    }
  }

  /** 한 번만: [end-15분, end]. iOS는 분 단위로 깨우므로 끝 시각을 다음 정각 분으로 올린다(일찍 깨면 다시 잠그지 못한다) */
  private static func once(_ name: String, endingAt exact: Date, _ cal: Calendar) {
    let end = Date(timeIntervalSince1970: (exact.timeIntervalSince1970 / 60).rounded(.up) * 60)
    let parts: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
    let schedule = DeviceActivitySchedule(
      intervalStart: cal.dateComponents(parts, from: end.addingTimeInterval(-window)),
      intervalEnd: cal.dateComponents(parts, from: end),
      repeats: false
    )
    start(name, schedule)
  }

  /** 매일 그 시각에: 자정을 넘지 않게 [b-15, b] 또는 (b < 15분이면) [b, b+15] */
  private static func daily(at minute: Int) {
    let (from, to) = minute >= 15 ? (minute - 15, minute) : (minute, minute + 15)
    let schedule = DeviceActivitySchedule(
      intervalStart: DateComponents(hour: from / 60, minute: from % 60),
      intervalEnd: DateComponents(hour: to / 60, minute: to % 60),
      repeats: true
    )
    start(String(format: "b-%02d%02d", minute / 60, minute % 60), schedule)
  }

  private static func start(_ name: String, _ schedule: DeviceActivitySchedule) {
    do {
      try center.startMonitoring(DeviceActivityName(name), during: schedule)
    } catch {
      NSLog("Lockgin: 모니터 \(name) 등록 실패: \(error)")
    }
  }
}
