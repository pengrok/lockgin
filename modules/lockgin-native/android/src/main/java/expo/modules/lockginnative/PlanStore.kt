package expo.modules.lockginnative

import android.content.Context
import android.util.Log

/** JS가 넘긴 집행 계획을 저장한다. 앱이 꺼져 있거나 재부팅된 뒤에도 접근성 서비스가 읽는다 */
object PlanStore {
  private const val PREFS = "lockgin"
  private const val KEY = "plan"

  @Volatile private var cachedJson: String? = null
  @Volatile private var cachedPlan: Plan = LockRules.EMPTY

  fun save(context: Context, json: String) {
    LockRules.parsePlan(json) // 잘못된 JSON이면 저장하기 전에 예외를 낸다
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).commit()
  }

  fun load(context: Context): Plan {
    val json = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)
      ?: return LockRules.EMPTY
    if (json == cachedJson) return cachedPlan
    return try {
      LockRules.parsePlan(json).also {
        cachedPlan = it
        cachedJson = json
      }
    } catch (e: Exception) {
      Log.w("Lockgin", "저장된 계획을 읽지 못했어요", e)
      LockRules.EMPTY
    }
  }
}
