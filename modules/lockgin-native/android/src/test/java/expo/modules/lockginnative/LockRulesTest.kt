package expo.modules.lockginnative

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

class LockRulesTest {
  private val tz: TimeZone = TimeZone.getTimeZone("Asia/Seoul")
  private fun t(s: String): Long =
    SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply { timeZone = tz }.parse(s)!!.time

  private val apps = Target(mode = "apps", allExcept = false, packages = setOf("com.game"))
  private fun plan(
    target: Target = apps,
    timerUntil: Long? = null,
    schedules: List<Schedule> = emptyList(),
    emergencyUntil: Long? = null,
  ) = Plan(target, timerUntil, schedules, emergencyUntil)

  // 2026-12-10 is Thursday (weekday 3)
  private val thuNight = Schedule(days = setOf(3), start = 22 * 60, end = 2 * 60, activeFrom = "2026-12-01", activeUntil = null, createdAt = null)

  @Test fun timerLocksUntilEnd() {
    val p = plan(timerUntil = t("2026-12-10T11:00:00"))
    assertTrue(LockRules.isEnforced(p, t("2026-12-10T10:59:59"), tz))
    assertFalse(LockRules.isEnforced(p, t("2026-12-10T11:00:00"), tz))
  }

  @Test fun overnightScheduleStillLockedAfterMidnight() {
    val p = plan(schedules = listOf(thuNight))
    assertTrue(LockRules.isEnforced(p, t("2026-12-11T01:00:00"), tz))
    assertFalse(LockRules.isEnforced(p, t("2026-12-11T02:00:00"), tz))
    assertFalse(LockRules.isEnforced(p, t("2026-12-10T21:59:00"), tz))
  }

  @Test fun activeUntilStopsFromThatDay() {
    val s = thuNight.copy(days = setOf(3, 4), activeUntil = "2026-12-11")
    assertTrue(LockRules.isEnforced(plan(schedules = listOf(s)), t("2026-12-10T23:00:00"), tz))
    assertFalse(LockRules.isEnforced(plan(schedules = listOf(s)), t("2026-12-11T23:00:00"), tz))
  }

  @Test fun activeFromInFutureDoesNotLockToday() {
    val s = thuNight.copy(activeFrom = "2026-12-11", days = setOf(3, 4))
    assertFalse(LockRules.isEnforced(plan(schedules = listOf(s)), t("2026-12-10T23:00:00"), tz))
    assertTrue(LockRules.isEnforced(plan(schedules = listOf(s)), t("2026-12-11T23:00:00"), tz))
  }

  @Test fun createdAtClipsFirstDay() {
    val s = Schedule(setOf(3), 9 * 60, 11 * 60, "2026-12-10", null, t("2026-12-10T10:00:00"))
    assertFalse(LockRules.isEnforced(plan(schedules = listOf(s)), t("2026-12-10T09:30:00"), tz))
    assertTrue(LockRules.isEnforced(plan(schedules = listOf(s)), t("2026-12-10T10:30:00"), tz))
  }

  @Test fun emergencyUnlocksThenRelocks() {
    val p = plan(timerUntil = t("2026-12-10T12:00:00"), emergencyUntil = t("2026-12-10T10:05:00"))
    assertFalse(LockRules.isEnforced(p, t("2026-12-10T10:03:00"), tz))
    assertTrue(LockRules.isEnforced(p, t("2026-12-10T10:05:00"), tz))
  }

  @Test fun emergencyOutlastingLockDoesNotRelock() {
    val p = plan(timerUntil = t("2026-12-10T10:02:00"), emergencyUntil = t("2026-12-10T10:05:00"))
    assertFalse(LockRules.isEnforced(p, t("2026-12-10T10:06:00"), tz))
  }

  @Test fun timerEndingInsideScheduleKeepsLock() {
    val s = Schedule(setOf(3), 21 * 60, 22 * 60, "2026-12-01", null, null)
    val p = plan(timerUntil = t("2026-12-10T21:30:00"), schedules = listOf(s))
    assertTrue(LockRules.isEnforced(p, t("2026-12-10T21:45:00"), tz))
  }

  private val allowed = setOf("expo.lockgin", "com.android.settings", "com.android.dialer", "com.android.systemui")
  private val launchers = setOf("com.android.launcher")

  @Test fun fullModeBlocksLauncherButAllowsPhoneAndSettings() {
    val p = plan(target = Target("full", false, emptySet()), timerUntil = t("2026-12-10T12:00:00"))
    val now = t("2026-12-10T10:00:00")
    assertTrue(LockRules.shouldBlock(p, "com.android.launcher", now, tz, allowed, launchers))
    assertTrue(LockRules.shouldBlock(p, "com.some.app", now, tz, allowed, launchers))
    assertFalse(LockRules.shouldBlock(p, "com.android.dialer", now, tz, allowed, launchers))
    assertFalse(LockRules.shouldBlock(p, "com.android.settings", now, tz, allowed, launchers))
    assertFalse(LockRules.shouldBlock(p, "expo.lockgin", now, tz, allowed, launchers))
  }

  @Test fun appsModeBlocksOnlyListed() {
    val p = plan(timerUntil = t("2026-12-10T12:00:00"))
    val now = t("2026-12-10T10:00:00")
    assertTrue(LockRules.shouldBlock(p, "com.game", now, tz, allowed, launchers))
    assertFalse(LockRules.shouldBlock(p, "com.other", now, tz, allowed, launchers))
    assertFalse(LockRules.shouldBlock(p, "com.android.launcher", now, tz, allowed, launchers))
  }

  @Test fun allExceptBlocksNewlyInstalledApps() {
    val p = plan(target = Target("apps", true, setOf("com.kakao.talk")), timerUntil = t("2026-12-10T12:00:00"))
    val now = t("2026-12-10T10:00:00")
    assertTrue(LockRules.shouldBlock(p, "com.installed.later", now, tz, allowed, launchers))
    assertFalse(LockRules.shouldBlock(p, "com.kakao.talk", now, tz, allowed, launchers))
    assertFalse(LockRules.shouldBlock(p, "com.android.launcher", now, tz, allowed, launchers))
    assertFalse(LockRules.shouldBlock(p, "com.android.settings", now, tz, allowed, launchers))
  }

  @Test fun nothingBlockedWhenNotLocked() {
    assertFalse(LockRules.shouldBlock(plan(), "com.game", t("2026-12-10T10:00:00"), tz, allowed, launchers))
  }

  @Test fun parsesPlanJsonFromJs() {
    val json = """
      {"target":{"platform":"android","mode":"apps","allExcept":true,"packages":["com.a"]},
       "timerUntil":1797000000000,"emergencyUntil":null,
       "schedules":[{"id":"x","days":[0,6],"start":1260,"end":1440,"activeFrom":"2026-12-10","createdAt":1796900000000}]}
    """.trimIndent()
    val p = LockRules.parsePlan(json)
    assertEquals(Target("apps", true, setOf("com.a")), p.target)
    assertEquals(1797000000000L, p.timerUntil)
    assertEquals(null, p.emergencyUntil)
    assertEquals(Schedule(setOf(0, 6), 1260, 1440, "2026-12-10", null, 1796900000000L), p.schedules[0])
  }
}
