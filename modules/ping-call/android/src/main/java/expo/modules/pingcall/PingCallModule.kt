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
