package dev.sinai.bible

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Bitmap
import android.graphics.drawable.Icon
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.IBinder

/** The chapter being read aloud: about how long it takes, and how far into it, in seconds. */
data class Reading(
  val title: String,
  val translation: String,
  val playing: Boolean,
  val lasts: Double,
  val at: Double,
)

/**
 * Lets a chapter be read on while Sinai is not in front, and shows it on the lock screen and among
 * the phone's media controls. The page reads; this only tells the phone so, and hands the page
 * what is pressed: `play`, `pause`, `previous` or `next`.
 */
class ReadingService : Service() {
  companion object {
    private const val CHANNEL = "reading"
    private const val NOTIFICATION = 1

    /** Hands the page what was pressed. */
    var press: (String) -> Unit = {}
    var shown: Reading? = null
      private set
    private var picture: Bitmap? = null
    private var running: ReadingService? = null

    fun show(context: Context, reading: Reading) {
      shown = reading
      running?.update()
      if (running != null) return
      // Not from behind other apps: the phone refuses. The chapter is read, for as long as it lets it.
      try {
        context.startService(Intent(context, ReadingService::class.java))
      } catch (_: IllegalStateException) {
      }
    }

    fun picture(drawn: Bitmap?) {
      picture = drawn
      running?.update()
    }

    fun hide(context: Context) {
      shown = null
      picture = null
      context.stopService(Intent(context, ReadingService::class.java))
    }
  }

  private lateinit var session: MediaSession
  private lateinit var audio: AudioManager
  private var focused = false
  /** Paused by the phone for a while, for a call or the like, and to go on after it. */
  private var waiting = false

  private val focus = AudioManager.OnAudioFocusChangeListener { change ->
    when (change) {
      AudioManager.AUDIOFOCUS_GAIN -> if (waiting) press("play")
      AudioManager.AUDIOFOCUS_LOSS, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
        focused = change != AudioManager.AUDIOFOCUS_LOSS
        waiting = focused && shown?.playing == true
        press("pause")
      }
    }
  }

  /** The headphones were pulled out: nobody wants the rest from the loudspeaker. */
  private val unplugged = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = press("pause")
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    audio = getSystemService(AudioManager::class.java)
    session = MediaSession(this, "Sinai")
    session.setSessionActivity(open())
    session.setCallback(object : MediaSession.Callback() {
      override fun onPlay() = press("play")
      override fun onPause() = press("pause")
      override fun onSkipToPrevious() = press("previous")
      override fun onSkipToNext() = press("next")
    })
    session.isActive = true
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(CHANNEL, "Read aloud", NotificationManager.IMPORTANCE_LOW)
      getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }
    registerReceiver(unplugged, IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY))
    running = this
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // A button of the notification itself, which phones before Android 13 show.
    intent?.action?.let(press)
    update()
    return START_NOT_STICKY
  }

  /** Swept away from the recent apps, the page is gone, and the reading with it. */
  override fun onTaskRemoved(rootIntent: Intent?) = stopSelf()

  override fun onDestroy() {
    running = null
    unregisterReceiver(unplugged)
    leaveFocus()
    session.release()
    super.onDestroy()
  }

  private fun update() {
    val now = shown ?: return stopSelf()
    if (now.playing) {
      waiting = false
      takeFocus()
    }
    session.setMetadata(
      MediaMetadata.Builder()
        .putString(MediaMetadata.METADATA_KEY_TITLE, now.title)
        .putString(MediaMetadata.METADATA_KEY_ARTIST, now.translation)
        .putLong(MediaMetadata.METADATA_KEY_DURATION, (now.lasts * 1000).toLong())
        .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, picture)
        .build(),
    )
    session.setPlaybackState(
      PlaybackState.Builder()
        .setActions(
          PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or
            PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_SKIP_TO_PREVIOUS or
            PlaybackState.ACTION_SKIP_TO_NEXT,
        )
        .setState(
          if (now.playing) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED,
          (now.at * 1000).toLong(),
          if (now.playing) 1f else 0f,
        )
        .build(),
    )
    try {
      startForeground(NOTIFICATION, notification(now))
    } catch (_: IllegalStateException) {
      // As when it is started: from behind other apps the phone may refuse.
    }
  }

  private fun notification(now: Reading): Notification {
    val (label, icon) =
      if (now.playing) "Pause" to android.R.drawable.ic_media_pause
      else "Play" to android.R.drawable.ic_media_play
    @Suppress("DEPRECATION") // Before Android 8 there are no channels.
    val builder =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL)
      else Notification.Builder(this)
    return builder
      .setSmallIcon(R.drawable.ic_reading)
      .setLargeIcon(picture)
      .setContentTitle(now.title)
      .setContentText(now.translation)
      .setContentIntent(open())
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(now.playing)
      .addAction(button("previous", "Previous verse", android.R.drawable.ic_media_previous))
      .addAction(button(if (now.playing) "pause" else "play", label, icon))
      .addAction(button("next", "Next verse", android.R.drawable.ic_media_next))
      .setStyle(
        Notification.MediaStyle()
          .setMediaSession(session.sessionToken)
          .setShowActionsInCompactView(0, 1, 2),
      )
      .build()
  }

  private fun button(command: String, label: String, icon: Int): Notification.Action {
    val intent = Intent(this, ReadingService::class.java).setAction(command)
    val pressed = PendingIntent.getService(this, 0, intent, PendingIntent.FLAG_IMMUTABLE)
    return Notification.Action.Builder(Icon.createWithResource(this, icon), label, pressed).build()
  }

  /** Back to Sinai as it was left. */
  private fun open(): PendingIntent =
    PendingIntent.getActivity(
      this,
      0,
      Intent(this, MainActivity::class.java),
      PendingIntent.FLAG_IMMUTABLE,
    )

  // The newer calls for this want Android 8; these do the same on all.
  @Suppress("DEPRECATION")
  private fun takeFocus() {
    if (focused) return
    focused = audio.requestAudioFocus(focus, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) ==
      AudioManager.AUDIOFOCUS_REQUEST_GRANTED
  }

  @Suppress("DEPRECATION")
  private fun leaveFocus() {
    audio.abandonAudioFocus(focus)
    focused = false
  }
}
