package dev.sinai.bible

import android.Manifest
import android.app.NotificationManager
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.graphics.BitmapFactory
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.annotation.Keep

// In the place of the one `tauri android init` makes (`scripts/android.mjs`), with what a chapter
// read aloud needs: to be heard with the phone locked, and to be shown there. And with what the
// day's reminder needs: the phone's leave, and its times (`Reminder.kt`).
class MainActivity : TauriActivity() {
  private var page: WebView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    // Started again by the phone, Sinai is handed what first opened it: the verse or the day
    // asked for then is not asked for now.
    if (
      savedInstanceState != null ||
        (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0
    ) {
      intent.setData(null)
    }
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  /**
   * A press on a widget or on the reminder, with Sinai open or resting. Kept as what opened it:
   * a Sinai the phone had closed is asked before its page is there to hear.
   */
  override fun onNewIntent(intent: Intent) {
    setIntent(intent)
    super.onNewIntent(intent)
  }

  override fun onWebViewCreate(webView: WebView) {
    page = webView
    webView.addJavascriptInterface(Media(), "SinaiMedia")
    webView.addJavascriptInterface(Remind(), "SinaiReminder")
    ReadingService.press = { command ->
      webView.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('mediacommand', { detail: '$command' }))",
        null,
      )
    }
  }

  override fun onPause() {
    super.onPause()
    // Tauri rests the page when Sinai leaves the front, and the voice with it.
    if (ReadingService.shown?.playing == true) page?.onResume()
  }

  /** The reader has answered whether Sinai may show notices: the page looks again. */
  override fun onRequestPermissionsResult(
    requestCode: Int,
    permissions: Array<out String>,
    grantResults: IntArray,
  ) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    page?.evaluateJavascript("window.dispatchEvent(new CustomEvent('reminderallowed'))", null)
  }

  /** `SinaiMedia` in the page (`src/mediaControls.ts`), which calls it on a thread of its own. */
  @Keep
  inner class Media {
    @JavascriptInterface
    fun show(title: String, translation: String, playing: Boolean, lasts: Double, at: Double) {
      runOnUiThread {
        ReadingService.show(this@MainActivity, Reading(title, translation, playing, lasts, at))
      }
    }

    /** The book's print, as the address `data:image/png;base64,…`. */
    @JavascriptInterface
    fun picture(data: String) {
      val bytes = Base64.decode(data.substringAfter(','), Base64.DEFAULT)
      val picture = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
      runOnUiThread { ReadingService.picture(picture) }
    }

    @JavascriptInterface
    fun hide() {
      runOnUiThread { ReadingService.hide(this@MainActivity) }
    }
  }

  /** `SinaiReminder` in the page (`src/reminder.ts`). */
  @Keep
  inner class Remind {
    @JavascriptInterface
    fun allowed(): Boolean =
      getSystemService(NotificationManager::class.java).areNotificationsEnabled()

    /** From Android 13 the reader is asked; before, notices are allowed until they turn them off. */
    @JavascriptInterface
    fun ask() {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !allowed()) {
        runOnUiThread { requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1) }
      }
    }

    @JavascriptInterface
    fun set(times: String, translation: String) = Reminder.set(this@MainActivity, times, translation)
  }
}
