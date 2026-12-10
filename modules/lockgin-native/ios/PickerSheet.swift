import FamilyControls
import SwiftUI

/** Apple 앱 선택 화면(FamilyActivityPicker)을 그대로 띄우고, 취소·완료만 붙인다 */
struct PickerSheet: View {
  @State private var selection: FamilyActivitySelection
  private let onFinish: (FamilyActivitySelection?) -> Void

  init(initial: FamilyActivitySelection, onFinish: @escaping (FamilyActivitySelection?) -> Void) {
    _selection = State(initialValue: initial)
    self.onFinish = onFinish
  }

  var body: some View {
    NavigationView {
      FamilyActivityPicker(selection: $selection)
        .navigationTitle("잠글 앱 고르기")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button("취소") { onFinish(nil) }
          }
          ToolbarItem(placement: .confirmationAction) {
            Button("완료") { onFinish(selection) }
          }
        }
    }
  }
}
