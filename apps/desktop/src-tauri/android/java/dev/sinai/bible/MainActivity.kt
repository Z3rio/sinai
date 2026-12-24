package dev.sinai.bible

import android.os.Bundle
import android.util.Base64
import android.graphics.BitmapFactory
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.annotation.Keep

// In the place of the one `tauri android init` makes (`scripts/android.mjs`), with what a chapter
// read aloud needs: to be heard with the phone locked, and to be shown there.
class MainActivity : TauriActivity() {
  private var page: WebView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    page = webView
    webView.addJavascriptInterface(Media(), "SinaiMedia")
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
}
