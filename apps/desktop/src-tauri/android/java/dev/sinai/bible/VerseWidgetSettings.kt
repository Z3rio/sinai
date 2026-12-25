package dev.sinai.bible

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.widget.CheckedTextView
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import kotlin.math.roundToInt

/**
 * A widget's own settings: the translation its verse is in. The launcher opens it for a widget
 * held on the home screen (Android 12 and later, `res/xml-v31`), never when one is added. The
 * translations that come with the app by name, the one the widget shows marked; a press chooses
 * and closes.
 *
 * It wears what the widget wears: its ink ground and accent, in the colour of the part of the
 * Bible the day's verse is from, the title in Literata.
 */
class VerseWidgetSettings : Activity() {
  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    val id =
      intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
    // Any app can ask for this screen: only for a widget of Sinai's is there something to choose.
    val widget = AppWidgetManager.getInstance(this).getAppWidgetInfo(id)?.provider
    if (widget?.packageName != packageName) {
      finish()
      return
    }
    // Left without a choice, the widget stays as it was.
    setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))

    val translations = translations(this)
    val shown = choices(this).getString("translation.$id", null) ?: ofThePhone(translations)
    val verse = today(this)
    val hue = verse?.hue ?: 85.0
    val ink = lch(0.88, 0.008, 85.0).colour
    val accent = lch(0.8, verse?.chroma ?: 0.0, hue).colour
    fun dp(value: Int) = (value * resources.displayMetrics.density).roundToInt()
    fun resource(attribute: Int) =
      TypedValue().also { theme.resolveAttribute(attribute, it, true) }.resourceId

    val list =
      LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(24), dp(32), dp(24), dp(24))
      }
    list.addView(
      TextView(this).apply {
        text = getString(R.string.verse_widget_translation)
        textSize = 28f
        setTextColor(ink)
        // Before Android 8 a typeface cannot be read from the app's resources: the system's serif.
        typeface =
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) resources.getFont(R.font.literata)
          else Typeface.SERIF
        setPadding(0, 0, 0, dp(16))
      }
    )
    for (translation in translations) {
      list.addView(
        CheckedTextView(this).apply {
          text = translation.name
          textSize = 17f
          setTextColor(ink)
          gravity = Gravity.CENTER_VERTICAL
          isChecked = translation.id == shown
          setCheckMarkDrawable(resource(android.R.attr.listChoiceIndicatorSingle))
          // After the mark, which makes the row as low as itself: room for a finger.
          minHeight = dp(56)
          checkMarkTintList = ColorStateList.valueOf(if (isChecked) accent else ink)
          setBackgroundResource(resource(android.R.attr.selectableItemBackground))
          setOnClickListener {
            choices(context).edit().putString("translation.$id", translation.id).apply()
            // The widget draws itself anew, as it does for a new day.
            sendBroadcast(
              Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                .setComponent(widget)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, intArrayOf(id))
            )
            finish()
          }
        }
      )
    }
    setContentView(
      FrameLayout(this).apply {
        // Clear of the phone's own bars at the top and the foot.
        fitsSystemWindows = true
        // The widget's ground: `--ground` of the Inset window in dark.
        setBackgroundColor(lch(0.15, 0.006, 85.0).mixed(lch(0.15, 0.05, hue), 0.24).colour)
        addView(ScrollView(context).apply { addView(list) })
      }
    )
  }
}
