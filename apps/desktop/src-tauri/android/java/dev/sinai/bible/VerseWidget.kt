package dev.sinai.bible

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.StaticLayout
import android.text.TextPaint
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.util.Calendar
import java.util.Locale
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import org.json.JSONObject

/** The verse for a day, as the widget and the reminder show it. */
internal class Verse(
  /** The place as the translation names and numbers it: `Psalm 23:1–2`. */
  val reference: String,
  val text: String,
  /** The verse's address on the web, after `/read/`: `kjv/psalms/23#v1`. */
  val address: String,
  /** The colour of the part of the Bible it is from, as `sections.ts` gives it. */
  val hue: Double,
  val chroma: Double,
)

/** A translation that comes with the app, as `verses.json` lists it. */
internal class Translation(val id: String, val name: String, val language: String)

private fun verses(context: Context) =
  JSONObject(context.resources.openRawResource(R.raw.verses).bufferedReader().use { it.readText() })

/** The translations a widget can show, in the order `verses.json` has them. */
internal fun translations(context: Context, all: JSONObject = verses(context)): List<Translation> =
  all.getJSONArray("translations").let { list ->
    (0 until list.length()).map { list.getJSONObject(it) }.map {
      Translation(it.getString("id"), it.getString("name"), it.getString("language"))
    }
  }

/**
 * The translation of a widget none was chosen for: the one in the phone's language; the King
 * James Version for English and for a language no bundled translation is in.
 */
internal fun ofThePhone(translations: List<Translation>): String {
  val spoken = Locale.getDefault().language
  return translations.firstOrNull { spoken != "en" && it.language == spoken }?.id ?: "kjv"
}

/**
 * The translation chosen for each widget in its settings (`VerseWidgetSettings.kt`), kept by the
 * widget's id as `translation.<id>`. A widget with none is as the phone's language has it.
 */
internal fun choices(context: Context) =
  context.getSharedPreferences("verse_widget", Context.MODE_PRIVATE)

/**
 * The day's verse where the phone is, from `res/raw/verses.json`: every day's verse in every
 * bundled translation, which `bible build-widget` writes when the app is built
 * (`scripts/android.mjs`). A widget asks nothing of the app or the network, so this is all it knows.
 * A widget asks for the translation chosen for it, the reminder (`Reminder.kt`) for the one being
 * read.
 */
internal fun today(context: Context, translation: String? = null): Verse? {
  val all = verses(context)
  val now = Calendar.getInstance()
  val name =
    String.format(
      Locale.ROOT,
      "%02d-%02d",
      now.get(Calendar.MONTH) + 1,
      now.get(Calendar.DAY_OF_MONTH),
    )
  val day = all.getJSONObject("days").optJSONObject(name) ?: return null
  val translations = translations(context, all)
  // The translation asked for; the phone's; the King James Version; else the first that has the
  // verse.
  val wanted =
    listOfNotNull(translation, ofThePhone(translations), "kjv") + translations.map { it.id }
  val verses = day.getJSONObject("verses")
  val words = wanted.firstNotNullOfOrNull { verses.optJSONObject(it) } ?: return null
  return Verse(
    words.getString("reference"),
    words.getString("text"),
    words.getString("address"),
    day.getDouble("hue"),
    day.getDouble("chroma"),
  )
}

/**
 * A colour as CSS's `oklab()` holds it, from `oklch()`. The widget wears the app's dark page as
 * `styles/app.css` works it out, and as the iPhone's widgets do (`ios/Widgets/Look.swift`).
 */
internal class Lab(val l: Double, val a: Double, val b: Double) {
  /** CSS's `color-mix(in oklab, this, other share)`. */
  fun mixed(other: Lab, share: Double) =
    Lab(l + (other.l - l) * share, a + (other.a - a) * share, b + (other.b - b) * share)

  val colour: Int
    get() {
      val long = (l + 0.3963377774 * a + 0.2158037573 * b).pow(3)
      val medium = (l - 0.1055613458 * a - 0.0638541728 * b).pow(3)
      val short = (l - 0.0894841775 * a - 1.2914855480 * b).pow(3)
      val (red, green, blue) =
        listOf(
          4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
          -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
          -0.0041960863 * long - 0.7034186147 * medium + 1.7076147010 * short,
        ).map { channel ->
          val within = channel.coerceIn(0.0, 1.0)
          val light = if (within <= 0.0031308) 12.92 * within else 1.055 * within.pow(1 / 2.4) - 0.055
          (light * 255).roundToInt()
        }
      return Color.rgb(red, green, blue)
    }
}

internal fun lch(lightness: Double, chroma: Double, hue: Double) =
  Lab(lightness, chroma * cos(Math.toRadians(hue)), chroma * sin(Math.toRadians(hue)))

/**
 * The verse for today on the home screen, small or wide: ink, the words in Literata, the reference
 * in caps in the colour of the verse's part of the Bible. It changes at midnight by itself, and a
 * press opens Sinai at the verse (`sinai://read/...`, which `address.ts` reads).
 *
 * The words are drawn here and shown as a picture: a widget's text is set by the launcher, which
 * cannot be given a typeface of the app's.
 */
open class VerseWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    if (ids.isEmpty()) return
    for (id in ids) show(context, manager, id)
    // Within ten minutes of the next midnight, once the phone is awake: the least a window can be,
    // and nothing the reader has to allow.
    val midnight =
      Calendar.getInstance().apply {
        add(Calendar.DAY_OF_YEAR, 1)
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }
    context
      .getSystemService(AlarmManager::class.java)
      .setWindow(AlarmManager.RTC, midnight.timeInMillis, 10 * 60_000L, newDay(context))
  }

  override fun onAppWidgetOptionsChanged(
    context: Context,
    manager: AppWidgetManager,
    id: Int,
    options: Bundle,
  ) {
    show(context, manager, id)
  }

  /** A widget taken off the home screen takes the translation chosen for it along. */
  override fun onDeleted(context: Context, ids: IntArray) {
    val kept = choices(context).edit()
    for (id in ids) kept.remove("translation.$id")
    kept.apply()
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    // A new day, or the clock, the time zone or the language set anew: the verse may be another.
    if (intent.action in ANOTHER_DAY) {
      val manager = AppWidgetManager.getInstance(context)
      onUpdate(context, manager, manager.getAppWidgetIds(ComponentName(context, javaClass)))
    }
  }

  override fun onDisabled(context: Context) {
    context.getSystemService(AlarmManager::class.java).cancel(newDay(context))
  }

  private fun newDay(context: Context) =
    PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, javaClass).setAction(NEW_DAY),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

  private fun show(context: Context, manager: AppWidgetManager, id: Int) {
    val verse = today(context, choices(context).getString("translation.$id", null)) ?: return
    // What the launcher says of the widget's size, in dp: narrow and tall upright, wide and low
    // on its side. Before it has said anything, the least the widget can be.
    val size = manager.getAppWidgetOptions(id)
    fun at(key: String, least: Int) = size.getInt(key).takeIf { it > 0 } ?: least
    manager.updateAppWidget(
      id,
      RemoteViews(
        views(
          context,
          verse,
          at(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 110),
          at(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110),
        ),
        views(
          context,
          verse,
          at(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 110),
          at(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 110),
        ),
      ),
    )
  }

  private fun views(context: Context, verse: Verse, width: Int, height: Int): RemoteViews {
    val wide = width >= WIDE
    val caps = if (wide) 10f else 9.5f
    val density = context.resources.displayMetrics.density
    // The room the words have: the margins, the reference and the gap above it taken away.
    val reference = lines(context, "Ag", caps, Typeface.create("sans-serif-medium", Typeface.NORMAL), 1000)
    val room = ((height - 2 * MARGIN - GAP) * density).toInt() - reference.height
    val words =
      fit(context, verse.text, if (wide) SIZES_WIDE else SIZES, ((width - 2 * MARGIN) * density).toInt(), room)
    val picture =
      Bitmap.createBitmap(context.resources.displayMetrics, words.width, words.height, Bitmap.Config.ARGB_8888)
    words.draw(Canvas(picture))

    val paper = lch(0.15, 0.006, 85.0)
    return RemoteViews(context.packageName, R.layout.verse_widget).apply {
      // `--ground` of the Inset window in dark, and `--accent`.
      setInt(R.id.ground, "setColorFilter", paper.mixed(lch(0.15, 0.05, verse.hue), 0.24).colour)
      setViewVisibility(R.id.sample, View.GONE)
      setImageViewBitmap(R.id.verse, picture)
      // A screen reader reads the whole verse.
      setContentDescription(R.id.verse, verse.text)
      setTextViewText(R.id.reference, verse.reference)
      setTextViewTextSize(R.id.reference, TypedValue.COMPLEX_UNIT_DIP, caps)
      setTextColor(R.id.reference, lch(0.8, verse.chroma, verse.hue).colour)
      setOnClickPendingIntent(
        R.id.widget,
        PendingIntent.getActivity(
          context,
          0,
          Intent(
            Intent.ACTION_VIEW,
            Uri.parse("sinai://read/${verse.address}"),
            context,
            MainActivity::class.java,
          ),
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        ),
      )
    }
  }

  /**
   * The words set in the largest of `sizes` that shows the whole verse in a box so wide and so
   * high, in pixels. One too long at the smallest is cut at the end of a word with an ellipsis,
   * with no comma or semicolon before it, and never set smaller.
   */
  private fun fit(context: Context, text: String, sizes: FloatArray, width: Int, height: Int): StaticLayout {
    // Before Android 8 a typeface cannot be read from the app's resources: the system's serif.
    val face =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.resources.getFont(R.font.literata)
      else Typeface.SERIF
    for (size in sizes) {
      val set = lines(context, text, size, face, width)
      if (set.height <= height) return set
    }
    val smallest = sizes.last()
    var words = text.split(' ')
    while (words.size > 1) {
      words = words.dropLast(1)
      val cut = words.joinToString(" ").trimEnd(',', ';', ':', '.', '–', '—') + "…"
      val set = lines(context, cut, smallest, face, width)
      if (set.height <= height) return set
    }
    return lines(context, text, smallest, face, width)
  }

  /** Words broken into lines so wide, in pixels, at a size in dp, in `--scripture-ink`. */
  private fun lines(context: Context, words: String, size: Float, face: Typeface, width: Int): StaticLayout {
    val paint =
      TextPaint(TextPaint.ANTI_ALIAS_FLAG).apply {
        typeface = face
        textSize = size * context.resources.displayMetrics.density
        color = lch(0.88, 0.008, 85.0).colour
      }
    return StaticLayout.Builder.obtain(words, 0, words.length, paint, width.coerceAtLeast(1)).build()
  }

  private companion object {
    const val NEW_DAY = "dev.sinai.bible.NEW_DAY"
    val ANOTHER_DAY =
      setOf(NEW_DAY, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED, Intent.ACTION_LOCALE_CHANGED)

    /** In dp: the widget's margins, the gap over the reference, and how wide a wide one is. */
    const val MARGIN = 16
    const val GAP = 8
    const val WIDE = 250

    /** The sizes the words are tried at, in dp: the iPhone's small and medium widgets'. */
    val SIZES = floatArrayOf(17f, 15f, 13f)
    val SIZES_WIDE = floatArrayOf(20f, 18f, 16f, 14.5f)
  }
}

/** The wide one: the same widget, offered at another size (`res/xml/verse_widget_wide.xml`). */
class WideVerseWidget : VerseWidget()
