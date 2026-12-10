package expo.modules.lockginnative

import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.TimeZone

/** mode: "full" | "apps". allExcept=true면 packages는 잠그지 않을 앱, false면 잠글 앱 */
data class Target(val mode: String, val allExcept: Boolean, val packages: Set<String>)

/** days: 월=0 … 일=6. start/end는 자정부터의 분. end <= start면 자정을 넘긴다 */
data class Schedule(
  val days: Set<Int>,
  val start: Int,
  val end: Int,
  val activeFrom: String,
  val activeUntil: String?,
  val createdAt: Long?,
)

data class Plan(
  val target: Target,
  val timerUntil: Long?,
  val schedules: List<Schedule>,
  val emergencyUntil: Long?,
)

/** JS src/domain의 getLockStatus·scheduleIntervals와 같은 규칙 */
object LockRules {
  private const val MIN = 60_000L

  /** 기기 언어가 불교력·일본력이어도 JS와 같은 양력 날짜를 쓴다 */
  private fun cal(tz: TimeZone, ts: Long): Calendar =
    GregorianCalendar(tz).apply { timeInMillis = ts }

  fun dateKey(ts: Long, tz: TimeZone): String {
    val c = cal(tz, ts)
    return "%04d-%02d-%02d".format(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH))
  }

  /** 그 날짜의 로컬 자정 */
  private fun dayCal(key: String, tz: TimeZone): Calendar {
    val (y, m, d) = key.split("-").map { it.toInt() }
    return GregorianCalendar(tz).apply {
      clear()
      set(y, m - 1, d, 0, 0, 0)
    }
  }

  private fun addDays(key: String, n: Int, tz: TimeZone): String {
    val c = dayCal(key, tz).apply { add(Calendar.DAY_OF_MONTH, n) }
    return dateKey(c.timeInMillis, tz)
  }

  /** 월=0 … 일=6 */
  private fun weekday(c: Calendar): Int = (c.get(Calendar.DAY_OF_WEEK) + 5) % 7

  private fun validOn(s: Schedule, key: String) =
    s.activeFrom <= key && (s.activeUntil == null || key < s.activeUntil)

  /** now를 포함하는 예약 구간이 있는가 (어제 시작해 자정을 넘긴 것 포함) */
  fun inSchedule(schedules: List<Schedule>, now: Long, tz: TimeZone): Boolean {
    val today = dateKey(now, tz)
    for (key in listOf(addDays(today, -1, tz), today)) {
      val day = dayCal(key, tz)
      val wd = weekday(day)
      for (s in schedules) {
        if (!validOn(s, key) || wd !in s.days) continue
        var start = startAt(day, s.start)
        val end = startAt(day, if (s.end <= s.start) s.end + 1440 else s.end)
        if (key == s.activeFrom && s.createdAt != null) start = maxOf(start, s.createdAt)
        if (start <= now && now < end) return true
      }
    }
    return false
  }

  /** 자정 + minutes. JS(day + minutes * MIN)와 같은 계산 */
  private fun startAt(day: Calendar, minutes: Int): Long = day.timeInMillis + minutes * MIN

  fun inLockPeriod(plan: Plan, now: Long, tz: TimeZone): Boolean =
    (plan.timerUntil != null && now < plan.timerUntil) || inSchedule(plan.schedules, now, tz)

  fun isEnforced(plan: Plan, now: Long, tz: TimeZone): Boolean {
    if (!inLockPeriod(plan, now, tz)) return false
    val emergency = plan.emergencyUntil
    return emergency == null || now >= emergency
  }

  fun shouldBlock(
    plan: Plan,
    pkg: String,
    now: Long,
    tz: TimeZone,
    alwaysAllowed: Set<String>,
    launchers: Set<String>,
    launchable: Set<String>,
  ): Boolean {
    if (pkg in alwaysAllowed) return false
    if (!isEnforced(plan, now, tz)) return false
    val t = plan.target
    // 홈 화면은 전체 잠금에서만 막는다
    if (pkg in launchers) return t.mode == "full"
    // 앱 아이콘이 없는 시스템 화면(제조사 설정, 로그인 창 등)은 막지 않는다. 설정·접근성 끄기를 막지 않기 위해서다
    if (pkg !in launchable) return false
    if (t.mode == "full") return true
    return if (t.allExcept) pkg !in t.packages else pkg in t.packages
  }

  private fun JSONObject.optLongOrNull(name: String): Long? =
    if (!has(name) || isNull(name)) null else getLong(name)

  private fun JSONObject.optStringOrNull(name: String): String? =
    if (!has(name) || isNull(name)) null else getString(name)

  private fun JSONArray.ints(): Set<Int> = (0 until length()).map { getInt(it) }.toSet()
  private fun JSONArray.strings(): Set<String> = (0 until length()).map { getString(it) }.toSet()

  fun parsePlan(json: String): Plan {
    val o = JSONObject(json)
    val t = o.getJSONObject("target")
    val target = Target(
      mode = t.optString("mode", "apps"),
      allExcept = t.optBoolean("allExcept", false),
      packages = t.optJSONArray("packages")?.strings() ?: emptySet(),
    )
    val arr = o.optJSONArray("schedules") ?: JSONArray()
    val schedules = (0 until arr.length()).map {
      val s = arr.getJSONObject(it)
      Schedule(
        days = s.getJSONArray("days").ints(),
        start = s.getInt("start"),
        end = s.getInt("end"),
        activeFrom = s.getString("activeFrom"),
        activeUntil = s.optStringOrNull("activeUntil"),
        createdAt = s.optLongOrNull("createdAt"),
      )
    }
    return Plan(target, o.optLongOrNull("timerUntil"), schedules, o.optLongOrNull("emergencyUntil"))
  }

  val EMPTY = Plan(Target("apps", false, emptySet()), null, emptyList(), null)
}
