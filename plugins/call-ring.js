// Rings like a phone call while PING is closed: call pushes become an insistent, full-screen notification
// that loops the ringtone until answered, cancelled by the caller, or 45 s pass.
// Message pushes become one notification per chat whose count goes up ("3 new messages") instead of stacking.
// Message pushes also wake PING's JS headless (WakeService) to download the message, so the sender sees "delivered".
// Other pushes go to expo-notifications.
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withAppBuildGradle, withDangerousMod, withMainActivity } = require('expo/config-plugins');

const SERVICE = `package com.kiran.ping

import android.app.ActivityManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.media.AudioAttributes
import android.net.Uri
import androidx.core.app.NotificationCompat
import com.facebook.react.HeadlessJsTaskService
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import org.json.JSONObject

class CallMessagingService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val data = remoteMessage.data["body"]?.let { runCatching { JSONObject(it) }.getOrNull() }
    val nm = getSystemService(NotificationManager::class.java)
    when {
      data?.optBoolean("hush") == true -> nm.cancel(TAG, ID)
      data?.optBoolean("call") == true -> if (!visible()) ring(nm, data.optString("text", "Incoming call"))
      data?.optBoolean("msg") == true -> if (!visible()) {
        message(nm, data.optString("chat"))
        runCatching {
          startService(Intent(this, WakeService::class.java))
          HeadlessJsTaskService.acquireWakeLockNow(this)
        }
      }
      else -> super.onMessageReceived(remoteMessage)
    }
  }

  // On screen, the app rings itself from the offer it already has.
  private fun visible(): Boolean {
    val info = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(info)
    return info.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }

  private fun ring(nm: NotificationManager, text: String) {
    if (nm.getNotificationChannel(CHANNEL) == null) {
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "Calls", NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(
          Uri.parse("android.resource://$packageName/raw/ring"),
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build(),
        )
        enableVibration(true)
        vibrationPattern = longArrayOf(0, 600, 900, 600, 900, 600, 900, 600)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      })
    }
    val open = PendingIntent.getActivity(
      this, 0, packageManager.getLaunchIntentForPackage(packageName)?.putExtra(CALL_EXTRA, true),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val icon = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: applicationInfo.icon
    val n = NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(icon)
      .setColor(0xFFC6FF3A.toInt())
      .setContentTitle("PING")
      .setContentText(text)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(open)
      .setFullScreenIntent(open, true)
      .setAutoCancel(true)
      .setTimeoutAfter(45_000)
      .build()
    n.flags = n.flags or Notification.FLAG_INSISTENT
    nm.notify(TAG, ID, n)
  }

  // The count lives on the notification itself: once it is opened or swiped away, the next message starts again at 1.
  private fun message(nm: NotificationManager, chat: String) {
    if (nm.getNotificationChannel(MSG_CHANNEL) == null) {
      nm.createNotificationChannel(NotificationChannel(MSG_CHANNEL, "Messages", NotificationManager.IMPORTANCE_HIGH).apply {
        enableVibration(true)
        vibrationPattern = longArrayOf(0, 180, 120, 180)
        lockscreenVisibility = Notification.VISIBILITY_PRIVATE
      })
    }
    val tag = MSG_TAG + chat
    val shown = nm.activeNotifications.firstOrNull { it.tag == tag && it.id == MSG_ID }
    val count = (shown?.notification?.extras?.getInt(COUNT) ?: 0) + 1
    val open = PendingIntent.getActivity(
      this, chat.hashCode(),
      Intent(Intent.ACTION_VIEW, Uri.parse("ping://chat/$chat")).setPackage(packageName),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val icon = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: applicationInfo.icon
    val n = NotificationCompat.Builder(this, MSG_CHANNEL)
      .setSmallIcon(icon)
      .setColor(0xFFC6FF3A.toInt())
      .setContentTitle("PING")
      .setContentText(if (count == 1) "1 new message" else "$count new messages")
      .setNumber(count)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_MESSAGE)
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .setContentIntent(open)
      .setAutoCancel(true)
      .addExtras(android.os.Bundle().apply { putInt(COUNT, count) })
      .build()
    nm.notify(tag, MSG_ID, n)
  }

  companion object {
    const val CALL_EXTRA = "ping.call"
    const val CHANNEL = "calls"
    const val TAG = "ping-call"
    const val ID = 1
    const val MSG_CHANNEL = "messages"
    const val MSG_TAG = "ping-chat:"
    const val MSG_ID = 2
    const val COUNT = "ping.count"
  }
}
`;

// Runs the JS task registered in index.js; the high-priority push lets it start while the app is closed.
const WAKE = `package com.kiran.ping

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

class WakeService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?) = HeadlessJsTaskConfig("PingWake", Arguments.createMap(), 20_000, true)
}
`;

// Opened by the call notification, PING shows over the lock screen and wakes it, like the phone app.
// Only for that launch: once the app leaves the screen, the lock screen hides it again.
const LOCK = `
  override fun onNewIntent(intent: android.content.Intent) {
    super.onNewIntent(intent)
    overLock(intent)
  }

  override fun onStop() {
    super.onStop()
    setShowWhenLocked(false)
    setTurnScreenOn(false)
  }

  private fun overLock(intent: android.content.Intent?) {
    if (intent?.getBooleanExtra(CallMessagingService.CALL_EXTRA, false) != true) return
    setShowWhenLocked(true)
    setTurnScreenOn(true)
  }
`;

module.exports = (config) => {
  config = withMainActivity(config, (c) => {
    let src = c.modResults.contents;
    if (!src.includes('overLock(')) {
      src = src.replace('super.onCreate(null)', 'super.onCreate(null)\n    overLock(intent)');
      src = src.replace(/\n}\s*$/, `\n${LOCK}}\n`);
    }
    c.modResults.contents = src;
    return c;
  });
  config = withDangerousMod(config, [
    'android',
    (c) => {
      const dir = path.join(c.modRequest.platformProjectRoot, 'app/src/main/java/com/kiran/ping');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'CallMessagingService.kt'), SERVICE);
      fs.writeFileSync(path.join(dir, 'WakeService.kt'), WAKE);
      return c;
    },
  ]);
  config = withAppBuildGradle(config, (c) => {
    const dep = "implementation 'com.google.firebase:firebase-messaging:25.0.1'";
    if (!c.modResults.contents.includes(dep)) c.modResults.contents = c.modResults.contents.replace(/dependencies \{\n/, `dependencies {\n    ${dep}\n`);
    return c;
  });
  // Priority 0 beats expo-notifications' -1, so FCM delivers to this subclass.
  return withAndroidManifest(config, (c) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    app.service = (app.service ?? []).filter((s) => !['.CallMessagingService', '.WakeService'].includes(s.$['android:name']));
    app.service.push({ $: { 'android:name': '.WakeService', 'android:exported': 'false' } });
    app.service.push({
      $: { 'android:name': '.CallMessagingService', 'android:exported': 'false' },
      'intent-filter': [{ action: [{ $: { 'android:name': 'com.google.firebase.MESSAGING_EVENT' } }] }],
    });
    return c;
  });
};
