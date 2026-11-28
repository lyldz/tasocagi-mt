package tr.bel.ilgin.tasocagi

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.widget.Toast
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

object AppUpdater {
  private const val GITHUB_REPO = "lyldz/tasocagi-mt"
  private const val LATEST_RELEASE_API = "https://api.github.com/repos/$GITHUB_REPO/releases/latest"

  data class ReleaseInfo(
    val version: String,
    val notes: String,
    val apkUrl: String?
  )

  fun isNewerVersion(latest: String, current: String): Boolean {
    val l = latest.trim().removePrefix("v").removePrefix("V").split("-")[0].split(".").map { it.toIntOrNull() ?: 0 }
    val c = current.trim().removePrefix("v").removePrefix("V").split("-")[0].split(".").map { it.toIntOrNull() ?: 0 }
    val maxLen = maxOf(l.size, c.size)
    for (i in 0 until maxLen) {
      val lv = l.getOrElse(i) { 0 }
      val cv = c.getOrElse(i) { 0 }
      if (lv != cv) return lv > cv
    }
    return false
  }

  private fun isActivityAlive(activity: Activity): Boolean =
    !activity.isFinishing && !activity.isDestroyed

  fun checkForUpdate(activity: Activity, silentIfUpToDate: Boolean = false) {
    Thread {
      var conn: HttpURLConnection? = null
      try {
        conn = (URL(LATEST_RELEASE_API).openConnection() as HttpURLConnection).apply {
          requestMethod = "GET"
          connectTimeout = 6000
          readTimeout = 6000
          setRequestProperty("Accept", "application/vnd.github+json")
          setRequestProperty("User-Agent", "Ilgin-TasOcagi-Android/${BuildConfig.VERSION_NAME}")
        }
        val code = conn.responseCode
        if (code != 200) {
          if (!silentIfUpToDate) {
            activity.runOnUiThread {
              if (!isActivityAlive(activity)) return@runOnUiThread
              Toast.makeText(
                activity,
                "Mevcut sürüm (v${BuildConfig.VERSION_NAME}) günceldir.",
                Toast.LENGTH_SHORT
              ).show()
            }
          }
          return@Thread
        }

        val body = conn.inputStream.bufferedReader().use { it.readText() }
        val json = JSONObject(body)
        val tag = json.optString("tag_name", BuildConfig.VERSION_NAME)
        val notes = json.optString("body", "Yeni sürüm yayınlandı.")
        val assets = json.optJSONArray("assets")
        var apkUrl: String? = null
        if (assets != null) {
          for (i in 0 until assets.length()) {
            val a = assets.getJSONObject(i)
            val name = a.optString("name", "")
            if (name.endsWith(".apk", ignoreCase = true)) {
              apkUrl = a.optString("browser_download_url", "")
              break
            }
          }
        }

        val cleanNotes = notes
          .replace("**", "")
          .replace("`", "")
          .replace(Regex("(?m)^#+\\s*"), "")
          .trim()
          .take(450)
        val info = ReleaseInfo(tag.removePrefix("v").removePrefix("V"), cleanNotes, apkUrl)
        activity.runOnUiThread {
          if (!isActivityAlive(activity)) return@runOnUiThread
          if (isNewerVersion(info.version, BuildConfig.VERSION_NAME) && !info.apkUrl.isNullOrBlank()) {
            AlertDialog.Builder(activity)
              .setTitle("Yeni Güncelleme: v${info.version}")
              .setMessage("Mevcut sürüm: v${BuildConfig.VERSION_NAME}\nYeni sürüm: v${info.version}\n\n${info.notes}")
              .setPositiveButton("İndir ve Kur") { _, _ ->
                downloadAndInstallApk(activity, info.apkUrl, info.version)
              }
              .setNegativeButton("Daha Sonra", null)
              .show()
          } else if (!silentIfUpToDate) {
            AlertDialog.Builder(activity)
              .setTitle("Uygulamanız Güncel")
              .setMessage("En son sürümü kullanıyorsunuz (v${BuildConfig.VERSION_NAME}).")
              .setPositiveButton("Tamam", null)
              .show()
          }
        }
      } catch (_: Exception) {
        if (!silentIfUpToDate) {
          activity.runOnUiThread {
            if (!isActivityAlive(activity)) return@runOnUiThread
            Toast.makeText(activity, "Güncelleme kontrolü yapılamadı. İnternet bağlantınızı kontrol edin.", Toast.LENGTH_SHORT).show()
          }
        }
      } finally {
        conn?.disconnect()
      }
    }.start()
  }

  private fun downloadAndInstallApk(activity: Activity, apkUrl: String, version: String) {
    if (!isActivityAlive(activity)) return
    val progressDialog = AlertDialog.Builder(activity)
      .setTitle("Güncelleme İndiriliyor")
      .setMessage("Taş Ocağı Takip v$version indiriliyor, lütfen bekleyin...")
      .setCancelable(false)
      .create()
    progressDialog.show()

    Thread {
      var conn: HttpURLConnection? = null
      try {
        val outFile = File(activity.cacheDir, "tasocagi-mt-v$version.apk")
        conn = (URL(apkUrl).openConnection() as HttpURLConnection).apply {
          instanceFollowRedirects = true
          connectTimeout = 15000
          readTimeout = 30000
        }
        if (conn.responseCode !in 200..299) {
          throw IllegalStateException("HTTP ${conn.responseCode}")
        }
        conn.inputStream.use { input ->
          FileOutputStream(outFile).use { output ->
            input.copyTo(output)
          }
        }
        val uri = FileProvider.getUriForFile(
          activity,
          "${activity.packageName}.fileprovider",
          outFile
        )
        val intent = Intent(Intent.ACTION_VIEW).apply {
          setDataAndType(uri, "application/vnd.android.package-archive")
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        activity.runOnUiThread {
          if (progressDialog.isShowing && isActivityAlive(activity)) {
            progressDialog.dismiss()
          }
          if (isActivityAlive(activity)) {
            activity.startActivity(intent)
          }
        }
      } catch (_: Exception) {
        activity.runOnUiThread {
          if (progressDialog.isShowing && isActivityAlive(activity)) {
            progressDialog.dismiss()
          }
          if (isActivityAlive(activity)) {
            Toast.makeText(activity, "APK indirilemedi. Tekrar deneyin.", Toast.LENGTH_LONG).show()
          }
        }
      } finally {
        conn?.disconnect()
      }
    }.start()
  }
}
