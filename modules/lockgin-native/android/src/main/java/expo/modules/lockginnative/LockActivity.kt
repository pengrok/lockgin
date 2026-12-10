package expo.modules.lockginnative

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.util.TimeZone

/** 잠긴 앱 위에 뜨는 잠금 화면. 잠금이 끝나면 스스로 닫힌다 */
class LockActivity : Activity() {
  private val handler = Handler(Looper.getMainLooper())
  private var full = false
  private val watch = object : Runnable {
    override fun run() {
      if (!LockRules.isEnforced(PlanStore.load(this@LockActivity), System.currentTimeMillis(), TimeZone.getDefault())) {
        finish()
        return
      }
      handler.postDelayed(this, 1_000L)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    full = intent.getBooleanExtra(EXTRA_FULL, false)
    setContentView(buildView())
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    full = intent.getBooleanExtra(EXTRA_FULL, full)
    setContentView(buildView())
  }

  override fun onResume() {
    super.onResume()
    handler.post(watch)
  }

  override fun onPause() {
    handler.removeCallbacks(watch)
    super.onPause()
  }

  @Deprecated("Activity.onBackPressed")
  @Suppress("DEPRECATION")
  override fun onBackPressed() {
    // 전체 잠금에서는 뒤로 가기로 벗어날 수 없다. 앱 잠금에서는 홈으로 보낸다
    if (!full) goHome()
  }

  private fun goHome() {
    startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    finish()
  }

  private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

  private fun buildView(): LinearLayout {
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(dp(32), dp(32), dp(32), dp(32))
      setBackgroundColor(Color.parseColor("#111827"))
    }
    root.addView(TextView(this).apply {
      text = "잠금 중"
      textSize = 32f
      setTextColor(Color.WHITE)
      gravity = Gravity.CENTER
    })
    root.addView(TextView(this).apply {
      text = if (full) "지금은 폰 전체가 잠겨 있어요.\n잠금이 끝나면 자동으로 풀려요." else "이 앱은 지금 잠겨 있어요.\n잠금이 끝나면 다시 쓸 수 있어요."
      textSize = 16f
      setTextColor(Color.parseColor("#D1D5DB"))
      gravity = Gravity.CENTER
      setPadding(0, dp(16), 0, dp(32))
    })
    root.addView(button("Lockgin 열기") {
      packageManager.getLaunchIntentForPackage(packageName)?.let {
        startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    })
    if (full) {
      root.addView(button("긴급 전화") {
        startActivity(Intent(Intent.ACTION_DIAL).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      })
    } else {
      root.addView(button("홈으로") { goHome() })
    }
    return root
  }

  private fun button(label: String, onClick: () -> Unit) = Button(this).apply {
    text = label
    isAllCaps = false
    setOnClickListener { onClick() }
    layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
      .apply { topMargin = dp(12) }
  }

  companion object {
    private const val EXTRA_FULL = "full"

    fun show(context: Context, full: Boolean) {
      context.startActivity(
        Intent(context, LockActivity::class.java)
          .putExtra(EXTRA_FULL, full)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION),
      )
    }
  }
}
