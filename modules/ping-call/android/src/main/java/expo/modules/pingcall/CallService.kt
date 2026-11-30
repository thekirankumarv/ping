package expo.modules.pingcall

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

class CallService : Service() {
  override fun onBind(intent: Intent?) = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val nm = getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(CHANNEL) == null)
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "Ongoing call", NotificationManager.IMPORTANCE_LOW))
    val open = PendingIntent.getActivity(
      this, 1, packageManager.getLaunchIntentForPackage(packageName),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val icon = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: applicationInfo.icon
    val n = NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(icon)
      .setColor(0xFFC6FF3A.toInt())
      .setContentTitle(intent?.getStringExtra("title") ?: "PING")
      .setContentText("Ongoing call · tap to return")
      .setOngoing(true)
      .setUsesChronometer(true)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setContentIntent(open)
      .build()
    val video = intent?.getBooleanExtra("video", false) == true
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
      ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or (if (video) ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA else 0)
    else 0
    runCatching { ServiceCompat.startForeground(this, ID, n, type) }.onFailure { stopSelf() }
    return START_NOT_STICKY
  }

  companion object {
    const val CHANNEL = "ongoing-call"
    const val ID = 3
  }
}
