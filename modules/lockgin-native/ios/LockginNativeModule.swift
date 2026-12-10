import ExpoModulesCore
import FamilyControls
import SwiftUI

public class LockginNativeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LockginNative")

    AsyncFunction("sync") { (planJson: String) in
      ShieldStore.savePlan(planJson)
      ShieldStore.apply()
      WakeScheduler.reschedule(LockRules.parse(planJson))
    }

    Function("getPermissionStatus") { () -> [String: Bool] in
      ["screenTime": AuthorizationCenter.shared.authorizationStatus == .approved]
    }

    AsyncFunction("requestPermission") { (name: String, promise: Promise) in
      guard name == "screenTime" else {
        promise.reject("ERR_UNKNOWN_PERMISSION", "unknown permission: \(name)")
        return
      }
      Task { @MainActor in
        do {
          try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
          promise.resolve(nil)
        } catch {
          // 사용자가 거절해도 오류로 끝내지 않는다. JS가 getPermissionStatus로 다시 확인한다
          NSLog("Lockgin: 스크린타임 권한 요청 실패: \(error)")
          promise.resolve(nil)
        }
      }
    }

    AsyncFunction("pickApps") { (current: String?, promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(current)
        return
      }
      let initial = ShieldStore.decodeSelection(current) ?? FamilyActivitySelection()
      weak var host: UIViewController?
      var finished = false
      let view = PickerSheet(initial: initial) { result in
        // "완료"를 빠르게 두 번 눌러도 한 번만 끝낸다
        guard !finished else { return }
        finished = true
        host?.dismiss(animated: true)
        if let result {
          promise.resolve(ShieldStore.encodeSelection(result) ?? current)
        } else {
          promise.resolve(current)
        }
      }
      let controller = UIHostingController(rootView: view)
      controller.isModalInPresentation = true // 아래로 쓸어내려 닫으면 결과가 사라지므로 버튼으로만 닫는다
      host = controller
      presenter.present(controller, animated: true)
    }.runOnQueue(.main)
  }
}
