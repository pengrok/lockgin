import DeviceActivity
import Foundation

/** 모니터 구간이 시작·끝날 때마다 저장된 계획으로 차단을 다시 계산한다. 앱이 꺼져 있어도 iOS가 깨운다 */
class DeviceActivityMonitorExtension: DeviceActivityMonitor {
  // 깨우는 시각이 경계보다 아주 조금 이르게 올 수 있어 몇 초 뒤 기준으로 계산한다
  private func refresh() {
    ShieldStore.apply(now: Date().addingTimeInterval(2))
  }

  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    refresh()
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    refresh()
  }
}
