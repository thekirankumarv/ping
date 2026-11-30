package expo.modules.pingcall

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import java.text.DateFormat
import java.util.Date

// Live location: follows the phone while sharing, even with PING closed, and hands each fix to PING's JS
// (LocationTask -> lib/location.ts), which encrypts and sends it. Stops itself when the sharing ends.
class LocationService : Service(), LocationListener {
  private val stop = Handler(Looper.getMainLooper())
  private var listening = false
  private var last = 0L

  override fun onBind(intent: Intent?) = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val until = intent?.getLongExtra("until", 0L) ?: 0L
    if (until <= System.currentTimeMillis()) {
      stopSelf()
      return START_NOT_STICKY
    }
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0
    if (runCatching { ServiceCompat.startForeground(this, ID, notice(until), type) }.isFailure) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (!listening) listen()
    stop.removeCallbacksAndMessages(null)
    stop.postDelayed({ stopSelf() }, until - System.currentTimeMillis())
    return START_NOT_STICKY
  }

  private fun listen() {
    if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED &&
      ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED
    ) return stopSelf()
    val lm = getSystemService(LocationManager::class.java)
    for (p in listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER))
      if (lm.isProviderEnabled(p)) runCatching { lm.requestLocationUpdates(p, 10_000L, 10f, this, Looper.getMainLooper()) }
    listening = true
  }

  // At most one update every 15 s reaches the chat.
  override fun onLocationChanged(loc: Location) {
    val now = System.currentTimeMillis()
    if (now - last < 15_000) return
    last = now
    deliver(this, loc)
  }

  override fun onDestroy() {
    stop.removeCallbacksAndMessages(null)
    runCatching { getSystemService(LocationManager::class.java).removeUpdates(this) }
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    super.onDestroy()
  }

  private fun notice(until: Long): android.app.Notification {
    val nm = getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(CHANNEL) == null)
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "Live location", NotificationManager.IMPORTANCE_LOW))
    val open = PendingIntent.getActivity(
      this, 2, packageManager.getLaunchIntentForPackage(packageName),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val icon = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: applicationInfo.icon
    return NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(icon)
      .setColor(0xFFC6FF3A.toInt())
      .setContentTitle("Sharing live location")
      .setContentText("Until ${DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(until))} · open PING to stop")
      .setOngoing(true)
      .setContentIntent(open)
      .build()
  }

  companion object {
    const val CHANNEL = "live-location"
    const val ID = 4

    fun deliver(context: Context, loc: Location) {
      val task = Intent(context, LocationTask::class.java)
        .putExtra("lat", loc.latitude)
        .putExtra("lng", loc.longitude)
        .putExtra("acc", loc.accuracy.toDouble())
        .putExtra("at", loc.time.toDouble())
      runCatching {
        context.startService(task)
        HeadlessJsTaskService.acquireWakeLockNow(context)
      }
    }
  }
}

class LocationTask : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?) =
    intent?.extras?.let { HeadlessJsTaskConfig("PingLocation", Arguments.fromBundle(it), 15_000, true) }
}
