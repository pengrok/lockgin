package expo.modules.lockginnative

import android.app.admin.DevicePolicyManager
import android.content.Context
import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LockginNativeModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("LockginNative")

    AsyncFunction("sync") { planJson: String ->
      PlanStore.save(context, planJson)
      LockAccessibilityService.instance?.requestCheck()
    }

    Function("getPermissionStatus") {
      val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
      mapOf(
        "accessibility" to LockAccessibilityService.isEnabled(context),
        "deviceAdmin" to dpm.isAdminActive(LockDeviceAdminReceiver.component(context)),
      )
    }

    AsyncFunction("requestPermission") { name: String ->
      when (name) {
        "accessibility" -> {
          context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
        "deviceAdmin" -> {
          val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
            .putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, LockDeviceAdminReceiver.component(context))
            .putExtra(
              DevicePolicyManager.EXTRA_ADD_EXPLANATION,
              "잠금 중에 Lockgin이 삭제되지 않도록 막아요. 다른 기기 관리 기능은 쓰지 않아요.",
            )
          val activity = appContext.currentActivity
          if (activity != null) activity.startActivity(intent)
          else context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
        else -> throw IllegalArgumentException("unknown permission: $name")
      }
    }

    AsyncFunction("listApps") {
      val pm = context.packageManager
      val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      pm.queryIntentActivities(intent, 0)
        .map { it.activityInfo.packageName to it.loadLabel(pm).toString() }
        .filter { (pkg, _) -> pkg != context.packageName }
        .distinctBy { it.first }
        .sortedBy { it.second }
        .map { (pkg, label) -> mapOf("packageName" to pkg, "label" to label) }
    }
  }
}
