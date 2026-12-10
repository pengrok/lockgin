import ManagedSettings
import ManagedSettingsUI
import UIKit

/** 잠긴 앱 위에 뜨는 Apple 차단 화면의 문구만 바꾼다 */
class ShieldConfigurationExtension: ShieldConfigurationDataSource {
  private func lockgin() -> ShieldConfiguration {
    ShieldConfiguration(
      backgroundBlurStyle: .systemMaterialDark,
      backgroundColor: UIColor(red: 0.07, green: 0.09, blue: 0.15, alpha: 1),
      title: ShieldConfiguration.Label(text: "잠금 중", color: .white),
      subtitle: ShieldConfiguration.Label(
        text: "이 앱은 지금 잠겨 있어요.\n긴급 해제는 Lockgin 앱에서 할 수 있어요.",
        color: .lightGray
      ),
      primaryButtonLabel: ShieldConfiguration.Label(text: "닫기", color: .black),
      primaryButtonBackgroundColor: .white
    )
  }

  override func configuration(shielding application: Application) -> ShieldConfiguration { lockgin() }
  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration { lockgin() }
  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration { lockgin() }
  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration { lockgin() }
}
