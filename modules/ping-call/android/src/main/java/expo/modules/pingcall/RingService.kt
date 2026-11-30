package expo.modules.pingcall

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

// Rings for an incoming call like the phone app: the chosen ringtone (the phone's own by default) at ringtone
// volume, looping with vibration, until answered, declined, cancelled by the caller, or 45 s pass.
// Follows the phone's ringer switch: silent stays silent, vibrate only vibrates.
class RingService : Service() {
  private val stop = Handler(Looper.getMainLooper())

  override fun onBind(intent: Intent?) = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val type = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE else 0
    val started = runCatching { ServiceCompat.startForeground(this, ID, alert(intent?.getStringExtra("text") ?: "Incoming call"), type) }
    if (started.isFailure) {
      stopSelf()
      return START_NOT_STICKY
    }
    Ring.caller = intent?.getStringExtra("chat")
    Ring.video = intent?.getBooleanExtra("video", false) == true
    Ring.play(this)
    stop.removeCallbacksAndMessages(null)
    stop.postDelayed({ stopSelf() }, 45_000)
    return START_NOT_STICKY
  }

  override fun onTimeout(startId: Int) = stopSelf()

  override fun onDestroy() {
    stop.removeCallbacksAndMessages(null)
    Ring.silence(this)
    Ring.caller = null
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    super.onDestroy()
  }

  private fun alert(text: String): Notification {
    val nm = getSystemService(NotificationManager::class.java)
    // Silent channel: the sound comes from the player above, so it follows ringtone volume and the chosen tone.
    if (nm.getNotificationChannel(CHANNEL) == null)
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "Incoming calls", NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(null, null)
        enableVibration(false)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      })
    val open = PendingIntent.getActivity(
      this, 0, packageManager.getLaunchIntentForPackage(packageName)?.putExtra("ping.call", true),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val icon = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: applicationInfo.icon
    return NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(icon)
      .setColor(0xFFC6FF3A.toInt())
      .setContentTitle("PING")
      .setContentText(text)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(open)
      .setFullScreenIntent(open, true)
      .setOngoing(true)
      .build()
  }

  companion object {
    const val CHANNEL = "incoming-call"
    const val ID = 1

    fun start(context: Context, text: String, chat: String, video: Boolean) = runCatching {
      context.startForegroundService(Intent(context, RingService::class.java).putExtra("text", text).putExtra("chat", chat).putExtra("video", video))
    }

    fun stop(context: Context) = context.stopService(Intent(context, RingService::class.java))
  }
}

// The ringtone picked in PING's settings; none means the phone's own ringtone.
object Ring {
  private var player: MediaPlayer? = null

  // Who is calling, from the push, while it rings: PING shows it before the call itself arrives over the network.
  var caller: String? = null
  var video = false

  // Plays once even if both the push ringer and the open app ask for it.
  fun play(context: Context) {
    if (player != null) return
    val mode = context.getSystemService(AudioManager::class.java).ringerMode
    if (mode != AudioManager.RINGER_MODE_SILENT)
      context.getSystemService(Vibrator::class.java)?.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 800, 1000), 0))
    if (mode != AudioManager.RINGER_MODE_NORMAL) return
    val attrs = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    // A picked tone that can't be read any more (deleted, moved) falls back to the phone's ringtone, then PING's own.
    val tones = listOfNotNull(uri(context), RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), Uri.parse("android.resource://${context.packageName}/raw/ring"))
    for (uri in tones) {
      val p = MediaPlayer()
      val ok = runCatching {
        p.setAudioAttributes(attrs)
        p.setDataSource(context, uri)
        p.isLooping = true
        p.prepare()
        p.start()
      }.isSuccess
      if (ok) {
        player = p
        return
      }
      p.release()
    }
  }

  fun silence(context: Context) {
    player?.runCatching { stop(); release() }
    player = null
    context.getSystemService(Vibrator::class.java)?.cancel()
  }

  private fun prefs(context: Context) = context.getSharedPreferences("ping.ring", Context.MODE_PRIVATE)

  fun uri(context: Context): Uri? = prefs(context).getString("uri", null)?.let(Uri::parse)

  fun set(context: Context, uri: Uri?) = prefs(context).edit().putString("uri", uri?.toString()).apply()

  fun name(context: Context): String =
    uri(context)?.let { runCatching { RingtoneManager.getRingtone(context, it)?.getTitle(context) }.getOrNull() } ?: "Phone ringtone"
}
