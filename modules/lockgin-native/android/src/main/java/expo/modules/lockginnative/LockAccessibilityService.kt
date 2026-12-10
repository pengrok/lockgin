package expo.modules.lockginnative

import android.accessibilityservice.AccessibilityService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.telecom.TelecomManager
import android.view.accessibility.AccessibilityEvent
import android.view.inputmethod.InputMethodManager
import java.util.TimeZone

/**
 * 어떤 앱이 화면에 열렸는지만 보고, 잠긴 앱이면 잠금 화면을 띄운다.
 * Google Play 정책에 따라 설정·접근성 설정·기기 관리자·앱 정보 화면은 절대 막지 않는다.
 */
class LockAccessibilityService : AccessibilityService() {
  private val handler = Handler(Looper.getMainLooper())
  private var lastPkg: String? = null
  private val tick = object : Runnable {
    override fun run() {
      check()
      handler.postDelayed(this, TICK_MS)
    }
  }

  override fun onServiceConnected() {
    instance = this
    handler.post(tick)
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
    val pkg = event.packageName?.toString() ?: return
    // 알림창·키보드·시스템 대화상자는 앱 위에 잠깐 겹쳐 뜰 뿐이라, 앞에 있는 앱으로 치지 않는다
    if (pkg !in Packages.get(this).overlays) lastPkg = pkg
    check()
  }

  /** 다른 스레드(JS 동기화)에서 부를 때는 메인 스레드로 넘긴다 */
  fun requestCheck() {
    handler.post { check() }
  }

  override fun onInterrupt() {}

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    if (instance === this) instance = null
    super.onDestroy()
  }

  /** 지금 앞에 있는 앱을 막아야 하면 잠금 화면을 띄운다 */
  fun check() {
    val pkg = lastPkg ?: return
    val plan = PlanStore.load(this)
    val now = System.currentTimeMillis()
    val apps = Packages.get(this)
    if (LockRules.shouldBlock(plan, pkg, now, TimeZone.getDefault(), apps.allowed, apps.launchers, apps.launchable)) {
      LockActivity.show(this, plan.target.mode == "full")
    }
  }

  companion object {
    private const val TICK_MS = 5_000L

    @Volatile var instance: LockAccessibilityService? = null
      private set

    /** 전화·긴급 통화·시스템 화면·키보드·설정·패키지 설치 관리자·Lockgin 자신은 언제나 허용 */
    private val FIXED_ALLOWED = setOf(
      "android",
      "com.android.systemui",
      "com.android.settings",
      "com.android.phone",
      "com.android.server.telecom",
      "com.android.emergency",
      "com.google.android.dialer",
      "com.samsung.android.dialer",
      "com.android.dialer",
      "com.android.incallui",
      "com.samsung.android.incallui",
      "com.android.packageinstaller",
      "com.google.android.packageinstaller",
      "com.android.permissioncontroller",
      "com.google.android.permissioncontroller",
      // 제조사별 설정·접근성 화면
      "com.samsung.accessibility",
      "com.samsung.android.accessibility.talkback",
      "com.google.android.settings.intelligence",
      "com.miui.securitycenter",
      "com.coloros.safecenter",
      "com.android.settings.intelligence",
    )

    private fun imes(context: Context): Set<String> = runCatching {
      (context.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager)
        .enabledInputMethodList.map { it.packageName }.toSet()
    }.getOrDefault(emptySet())

    /** 앱 위에 겹쳐 뜨는 창의 패키지 */
    fun overlays(context: Context): Set<String> = imes(context) + setOf("com.android.systemui", "android")

    fun alwaysAllowed(context: Context): Set<String> {
      val out = HashSet(FIXED_ALLOWED)
      out.add(context.packageName)
      runCatching {
        (context.getSystemService(Context.TELECOM_SERVICE) as TelecomManager).defaultDialerPackage
      }.getOrNull()?.let { out.add(it) }
      out.addAll(imes(context))
      return out
    }

    private fun query(context: Context, category: String): Set<String> =
      context.packageManager
        .queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(category), PackageManager.MATCH_ALL)
        .map { it.activityInfo.packageName }
        .toSet()

    /** 홈 화면 앱 */
    fun launchers(context: Context): Set<String> = query(context, Intent.CATEGORY_HOME)

    /** 앱 서랍에 아이콘이 있는 앱 */
    fun launchable(context: Context): Set<String> = query(context, Intent.CATEGORY_LAUNCHER)

    fun isEnabled(context: Context): Boolean {
      val enabled = Settings.Secure.getString(
        context.contentResolver,
        Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
      ) ?: return false
      val me = ComponentName(context, LockAccessibilityService::class.java)
      return enabled.split(':').any { ComponentName.unflattenFromString(it) == me }
    }
  }
}
