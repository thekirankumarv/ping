package expo.modules.pingcall

import android.content.Intent
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PingCallModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)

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
  }
}
