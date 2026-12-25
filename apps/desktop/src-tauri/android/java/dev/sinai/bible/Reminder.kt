package dev.sinai.bible

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONArray

/**
 * The reminder: one notice a day at the reader's hour, with the day's verse and nothing else. The
 * page says when (`src/reminder.ts`): the coming fourteen days, each time Sinai is opened. Here the
 * notice is shown, with the app closed, and the next one waited for.
 */
class Reminder : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == NOTICE) show(context)
    // After a notice, the next. A restart and an update forget what was waited for.
    await(context)
  }

  companion object {
    private const val NOTICE = "dev.sinai.bible.NOTICE"
    private const val CHANNEL = "reminder"

    /** Not the number of the chapter read aloud (`ReadingService.kt`), which may be showing. */
    private const val NUMBER = 2

    private fun kept(context: Context) =
      context.getSharedPreferences("reminder", Context.MODE_PRIVATE)

    /** The times of the coming notices, milliseconds as JSON, in place of those set before. */
    fun set(context: Context, times: String, translation: String) {
      kept(context).edit().putString("times", times).putString("translation", translation).apply()
      await(context)
    }

    /**
     * Waits for the nearest time still to come, also on a phone lying still. The phone chooses the
     * minute, within the hour at the latest: to the minute, the reader would have to allow exact
     * alarms. A time that passed while the phone was off is let go.
     */
    // shortcut: in another time zone the hour is the old one's until Sinai is opened there;
    // listen for TIMEZONE_CHANGED and keep the hour itself if readers who travel ask.
    private fun await(context: Context) {
      val times = JSONArray(kept(context).getString("times", "[]"))
      val now = System.currentTimeMillis()
      val next = (0 until times.length()).map { times.getLong(it) }.filter { it > now }.minOrNull()
      val alarms = context.getSystemService(AlarmManager::class.java)
      val notice =
        PendingIntent.getBroadcast(
          context,
          0,
          Intent(context, Reminder::class.java).setAction(NOTICE),
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
      if (next == null) alarms.cancel(notice)
      else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, notice)
    }

    /**
     * The day's verse under its reference; the phone names Sinai above them. One notice, which a
     * new day's takes the place of: they never pile up. A press opens Today (`sinai://today`).
     */
    private fun show(context: Context) {
      val verse = today(context, kept(context).getString("translation", null)) ?: return
      val notices = context.getSystemService(NotificationManager::class.java)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        notices.createNotificationChannel(
          NotificationChannel(CHANNEL, "Verse for today", NotificationManager.IMPORTANCE_DEFAULT),
        )
      }
      val open =
        PendingIntent.getActivity(
          context,
          0,
          Intent(Intent.ACTION_VIEW, Uri.parse("sinai://today"), context, MainActivity::class.java),
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
      @Suppress("DEPRECATION") // Before Android 8 there are no channels.
      val builder =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CHANNEL)
        else Notification.Builder(context)
      notices.notify(
        NUMBER,
        builder
          .setSmallIcon(R.drawable.ic_reading)
          .setContentTitle(verse.reference)
          .setContentText(verse.text)
          .setStyle(Notification.BigTextStyle().bigText(verse.text))
          .setContentIntent(open)
          .setAutoCancel(true)
          .build(),
      )
    }
  }
}
