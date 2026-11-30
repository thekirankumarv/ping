package expo.modules.pingcall

import android.app.Activity
import android.content.Intent
import android.media.RingtoneManager
import android.net.Uri
import androidx.core.content.ContextCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val PICK = 7301

class PingCallModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)
  private var picking: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("PingCall")

    // Must be called while PING is on screen: Android only lets a foreground app start mic access that outlives it.
    Function("start") { title: String, video: Boolean ->
      val intent = Intent(context, CallService::class.java).putExtra("title", title).putExtra("video", video)
      runCatching { ContextCompat.startForegroundService(context, intent) }
      Unit
    }

    Function("stop") {
      context.stopService(Intent(context, CallService::class.java))
      Unit
    }

    // Rings for an incoming call while PING is open; no-op if the push ringer (RingService) already is.
    Function("ring") { Ring.play(context) }

    Function("stopRinging") {
      RingService.stop(context)
      Ring.silence(context)
    }

    Function("ringing") { Ring.caller?.let { mapOf("chat" to it, "video" to Ring.video) } }

    // Chats whose message pushes PING turns into a preview itself (see plugins/call-ring.js), instead of "N new messages".
    Function("setPreviewChats") { ids: List<String> ->
      context.getSharedPreferences("ping.previews", android.content.Context.MODE_PRIVATE).edit().putStringSet("chats", ids.toSet()).apply()
    }

    // Where the phone is now: a fresh fix if one comes within 10 s, else the last known one; null if none.
    AsyncFunction("currentLocation") { promise: Promise ->
      val lm = context.getSystemService(android.location.LocationManager::class.java)
      val providers = listOf(android.location.LocationManager.GPS_PROVIDER, android.location.LocationManager.NETWORK_PROVIDER).filter { lm.isProviderEnabled(it) }
      val known = providers.mapNotNull { runCatching { lm.getLastKnownLocation(it) }.getOrNull() }.maxByOrNull { it.time }
      val answer = { l: android.location.Location? ->
        promise.resolve(l?.let { mapOf("lat" to it.latitude, "lng" to it.longitude, "acc" to it.accuracy.toDouble(), "at" to it.time.toDouble()) })
      }
      if (providers.isEmpty()) return@AsyncFunction answer(known)
      var done = false
      val timeout = android.os.Handler(android.os.Looper.getMainLooper())
      timeout.postDelayed({ if (!done) { done = true; answer(known) } }, 10_000)
      runCatching {
        androidx.core.location.LocationManagerCompat.getCurrentLocation(lm, providers.first(), null as androidx.core.os.CancellationSignal?, ContextCompat.getMainExecutor(context)) { l ->
          if (!done) { done = true; timeout.removeCallbacksAndMessages(null); answer(l ?: known) }
        }
      }.onFailure { if (!done) { done = true; answer(known) } }
    }

    // Live location runs natively until `until` (ms), so it keeps going with PING closed.
    Function("startLive") { until: Double ->
      runCatching { ContextCompat.startForegroundService(context, Intent(context, LocationService::class.java).putExtra("until", until.toLong())) }
      Unit
    }

    Function("stopLive") {
      context.stopService(Intent(context, LocationService::class.java))
      Unit
    }

    // Downloads a release APK from the private releases repo. GitHub answers with a redirect to signed
    // storage, which must not get the token, so redirects are followed by hand.
    AsyncFunction("downloadUpdate") { url: String, token: String ->
      var target = java.net.URL(url)
      var auth = true
      var conn: java.net.HttpURLConnection
      while (true) {
        conn = target.openConnection() as java.net.HttpURLConnection
        conn.instanceFollowRedirects = false
        conn.setRequestProperty("Accept", "application/octet-stream")
        conn.setRequestProperty("User-Agent", "PING")
        if (auth) conn.setRequestProperty("Authorization", "Bearer $token")
        val code = conn.responseCode
        if (code !in 300..399) {
          if (code != 200) throw Exception("Download failed ($code)")
          break
        }
        target = java.net.URL(target, conn.getHeaderField("Location"))
        auth = false
        conn.disconnect()
      }
      val out = java.io.File(context.cacheDir, "ping-update.apk")
      conn.inputStream.use { i -> out.outputStream().use { o -> i.copyTo(o) } }
      out.absolutePath
    }

    // Opens Android's installer; the first time, Android asks to allow installs from PING instead.
    Function("installApk") { path: String ->
      if (android.os.Build.VERSION.SDK_INT >= 26 && !context.packageManager.canRequestPackageInstalls()) {
        context.startActivity(
          Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
        return@Function "permission"
      }
      val uri = androidx.core.content.FileProvider.getUriForFile(context, "${context.packageName}.FileSystemFileProvider", java.io.File(path))
      context.startActivity(
        Intent(Intent.ACTION_VIEW)
          .setDataAndType(uri, "application/vnd.android.package-archive")
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK),
      )
      "started"
    }

    Function("ringtoneName") { Ring.name(context) }

    // Android's own ringtone picker; resolves with the new tone's name, or null if cancelled.
    AsyncFunction("pickRingtone") { promise: Promise ->
      val current = Ring.uri(context) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_RINGTONE)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Call ringtone")
        .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
        .putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE))
        .putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, current)
      picking = promise
      appContext.throwingActivity.startActivityForResult(intent, PICK)
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != PICK) return@OnActivityResult
      val promise = picking ?: return@OnActivityResult
      picking = null
      if (payload.resultCode != Activity.RESULT_OK) return@OnActivityResult promise.resolve(null)
      @Suppress("DEPRECATION")
      val uri = payload.data?.getParcelableExtra<Uri>(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
      // "Default ringtone" is stored as none, so it follows the phone's ringtone if that changes later.
      Ring.set(context, uri?.takeUnless { RingtoneManager.isDefault(it) })
      promise.resolve(Ring.name(context))
    }
  }
}
