package expo.modules.lockginnative

import android.app.admin.DeviceAdminReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent

/** 정책 없는 기기 관리자. 켜져 있는 동안 Android가 Lockgin 삭제를 거부한다 */
class LockDeviceAdminReceiver : DeviceAdminReceiver() {
  override fun onDisableRequested(context: Context, intent: Intent): CharSequence =
    "기기 관리자를 끄면 잠금 중에도 Lockgin을 삭제할 수 있게 돼요."

  companion object {
    fun component(context: Context) = ComponentName(context, LockDeviceAdminReceiver::class.java)
  }
}
