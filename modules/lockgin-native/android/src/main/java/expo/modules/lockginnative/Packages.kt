package expo.modules.lockginnative

import android.content.Context
import android.os.SystemClock

/** 패키지 목록은 5초마다 계산하기엔 비싸서 잠깐 저장해 둔다. 새로 설치한 앱은 최대 30초 안에 반영된다 */
class Packages private constructor(
  val allowed: Set<String>,
  val launchers: Set<String>,
  val launchable: Set<String>,
  val overlays: Set<String>,
  private val at: Long,
) {
  companion object {
    private const val TTL_MS = 30_000L
    @Volatile private var cached: Packages? = null

    fun get(context: Context): Packages {
      val now = SystemClock.elapsedRealtime()
      cached?.let { if (now - it.at < TTL_MS) return it }
      return Packages(
        LockAccessibilityService.alwaysAllowed(context),
        LockAccessibilityService.launchers(context),
        LockAccessibilityService.launchable(context),
        LockAccessibilityService.overlays(context),
        now,
      ).also { cached = it }
    }
  }
}
