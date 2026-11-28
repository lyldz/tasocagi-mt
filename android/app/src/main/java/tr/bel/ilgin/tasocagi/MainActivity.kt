package tr.bel.ilgin.tasocagi

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.URLUtil
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : AppCompatActivity() {

  private lateinit var webView: WebView
  private lateinit var swipeRefresh: SwipeRefreshLayout
  private val prefs by lazy { getSharedPreferences("tasocagi_prefs", MODE_PRIVATE) }

  companion object {
    private const val KEY_SERVER_URL = "server_url"
    private const val LOCAL_ASSET_URL = "file:///android_asset/web/index.html"
  }

  inner class AndroidBridge {
    @JavascriptInterface
    fun checkUpdate() {
      runOnUiThread {
        AppUpdater.checkForUpdate(this@MainActivity, silentIfUpToDate = false)
      }
    }

    @JavascriptInterface
    fun shareText(text: String, preferWhatsApp: Boolean) {
      runOnUiThread {
        if (preferWhatsApp) {
          val waPackages = listOf("com.whatsapp", "com.whatsapp.w4b")
          for (pkg in waPackages) {
            try {
              val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                setPackage(pkg)
                putExtra(Intent.EXTRA_TEXT, text)
              }
              startActivity(intent)
              return@runOnUiThread
            } catch (_: Exception) {
              // Try next WhatsApp package or chooser
            }
          }
        }
        try {
          val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, text)
          }
          startActivity(Intent.createChooser(intent, "WhatsApp veya uygulama ile paylaş"))
        } catch (_: Exception) {
          Toast.makeText(this@MainActivity, "Paylaşım uygulaması açılamadı.", Toast.LENGTH_SHORT).show()
        }
      }
    }

    @JavascriptInterface
    fun shareFileContent(fileName: String, mimeType: String, contentText: String, summaryText: String) {
      Thread {
        try {
          val safeName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
          val outFile = File(cacheDir, safeName)
          outFile.writeText(contentText, Charsets.UTF_8)
          val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", outFile)
          val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = mimeType.ifBlank { "*/*" }
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, safeName)
            if (summaryText.isNotBlank()) {
              putExtra(Intent.EXTRA_TEXT, summaryText)
            }
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          }
          runOnUiThread {
            startActivity(Intent.createChooser(shareIntent, "WhatsApp veya uygulama ile paylaş"))
          }
        } catch (_: Exception) {
          runOnUiThread {
            Toast.makeText(this@MainActivity, "Dosya paylaşılamadı.", Toast.LENGTH_SHORT).show()
          }
        }
      }.start()
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    // Clean light/dark status bar handling without overlapping Android 15 system bars
    WindowCompat.setDecorFitsSystemWindows(window, true)

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(Color.parseColor("#0F4C81"))
    }

    // Minimal native top bar for Server URL & In-App Update check
    val bar = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      setBackgroundColor(Color.parseColor("#0F4C81"))
      setPadding(32, 22, 28, 22)
      gravity = Gravity.CENTER_VERTICAL
    }
    val titleTv = TextView(this).apply {
      text = "Taş Ocağı Vardiya  v${BuildConfig.VERSION_NAME}"
      setTextColor(Color.WHITE)
      textSize = 14f
      layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    val updateBtn = TextView(this).apply {
      text = "Güncelle"
      setTextColor(Color.parseColor("#FDE68A"))
      textSize = 13f
      setPadding(18, 10, 18, 10)
      setOnClickListener { AppUpdater.checkForUpdate(this@MainActivity, silentIfUpToDate = false) }
    }
    val serverBtn = TextView(this).apply {
      text = "Sunucu"
      setTextColor(Color.WHITE)
      textSize = 13f
      setPadding(18, 10, 8, 10)
      setOnClickListener { showServerModeDialog() }
    }
    bar.addView(titleTv)
    bar.addView(updateBtn)
    bar.addView(serverBtn)

    swipeRefresh = SwipeRefreshLayout(this).apply {
      setBackgroundColor(Color.parseColor("#F5F4F0"))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        0,
        1f
      )
    }

    webView = WebView(this).apply {
      settings.javaScriptEnabled = true
      settings.domStorageEnabled = true
      settings.databaseEnabled = true
      settings.allowFileAccess = true
      settings.allowContentAccess = true
      settings.useWideViewPort = true
      settings.loadWithOverviewMode = true
      addJavascriptInterface(AndroidBridge(), "AndroidBridge")
      CookieManager.getInstance().setAcceptCookie(true)
      CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

      webChromeClient = WebChromeClient()
      webViewClient = object : WebViewClient() {
        override fun onPageFinished(view: WebView?, url: String?) {
          swipeRefresh.isRefreshing = false
        }

        override fun onReceivedError(
          view: WebView?,
          request: WebResourceRequest?,
          error: WebResourceError?
        ) {
          if (request?.isForMainFrame == true) {
            swipeRefresh.isRefreshing = false
            val failedUrl = request.url?.toString() ?: ""
            if (!failedUrl.startsWith("file://")) {
              Toast.makeText(
                this@MainActivity,
                "Sunucuya ulaşılamadı, cihaz içi moda geçiliyor...",
                Toast.LENGTH_LONG
              ).show()
              webView.loadUrl(LOCAL_ASSET_URL)
            }
          }
        }
      }

      // Direct Word (.docx) / Excel (.xlsx) download + WhatsApp share sheet for Yönetici & Çavuş
      setDownloadListener { url, _, contentDisposition, mimeType, _ ->
        downloadAndShareReport(url, contentDisposition, mimeType)
      }
    }

    swipeRefresh.addView(webView)
    swipeRefresh.setOnRefreshListener { webView.reload() }

    root.addView(bar)
    root.addView(swipeRefresh)

    // Ensure proper insets on Android 15 (API 35) edge-to-edge devices
    ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
      v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      insets
    }

    setContentView(root)

    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        if (webView.canGoBack()) webView.goBack() else finish()
      }
    })

    // Default to instant on-device mode unless a custom server URL is explicitly saved
    val savedUrl = prefs.getString(KEY_SERVER_URL, "")
    if (savedUrl.isNullOrBlank()) {
      webView.loadUrl(LOCAL_ASSET_URL)
    } else {
      webView.loadUrl(savedUrl)
    }

    // Silent background update check on launch
    AppUpdater.checkForUpdate(this, silentIfUpToDate = true)
  }

  private fun showServerModeDialog() {
    val current = prefs.getString(KEY_SERVER_URL, "") ?: ""
    val input = EditText(this).apply {
      setText(current)
      hint = "Boş bırak = Cihaz İçi Mod • veya http://IP:5055"
      setPadding(36, 28, 36, 28)
    }
    AlertDialog.Builder(this)
      .setTitle("Bağlantı Modu / Sunucu")
      .setMessage("Şu an sunucunuz yoksa 'Cihaz İçi Mod' ile tüm özellikleri hemen deneyebilirsiniz. Kendi sunucunuz hazır olduğunda adresini buraya yazabilirsiniz:")
      .setView(input)
      .setPositiveButton("Sunucuya Bağlan") { _, _ ->
        val raw = input.text.toString().trim().trimEnd('/')
        if (raw.isEmpty()) {
          prefs.edit().remove(KEY_SERVER_URL).apply()
          webView.loadUrl(LOCAL_ASSET_URL)
        } else {
          val normalized = if (raw.startsWith("http://") || raw.startsWith("https://")) raw else "http://$raw"
          prefs.edit().putString(KEY_SERVER_URL, normalized).apply()
          webView.loadUrl(normalized)
        }
      }
      .setNeutralButton("Cihaz İçi Mod") { _, _ ->
        prefs.edit().remove(KEY_SERVER_URL).apply()
        webView.loadUrl(LOCAL_ASSET_URL)
        Toast.makeText(this, "Cihaz içi mod açıldı.", Toast.LENGTH_SHORT).show()
      }
      .setNegativeButton("İptal", null)
      .show()
  }

  private fun downloadAndShareReport(url: String, contentDisposition: String?, mimeType: String?) {
    if (url.startsWith("file://")) {
      Toast.makeText(this, "Word/Excel dosyası oluşturmak için sunucu bağlantısı gereklidir.", Toast.LENGTH_LONG).show()
      return
    }
    val cookie = CookieManager.getInstance().getCookie(url)
    val fileName = URLUtil.guessFileName(url, contentDisposition, mimeType)
    Toast.makeText(this, "$fileName hazırlanıyor...", Toast.LENGTH_SHORT).show()

    Thread {
      try {
        val outFile = File(cacheDir, fileName)
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
          if (!cookie.isNullOrBlank()) setRequestProperty("Cookie", cookie)
          connectTimeout = 10000
          readTimeout = 20000
        }
        if (conn.responseCode != 200) {
          runOnUiThread {
            Toast.makeText(this, "Bu dosyayı indirme yetkiniz yok.", Toast.LENGTH_SHORT).show()
          }
          return@Thread
        }
        conn.inputStream.use { input ->
          FileOutputStream(outFile).use { output ->
            input.copyTo(output)
          }
        }
        val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", outFile)
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
          type = mimeType ?: "*/*"
          putExtra(Intent.EXTRA_STREAM, uri)
          putExtra(Intent.EXTRA_SUBJECT, fileName)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        runOnUiThread {
          startActivity(Intent.createChooser(shareIntent, "WhatsApp veya uygulama ile paylaş"))
        }
      } catch (_: Exception) {
        runOnUiThread {
          Toast.makeText(this, "Dosya indirilemedi.", Toast.LENGTH_SHORT).show()
        }
      }
    }.start()
  }
}
