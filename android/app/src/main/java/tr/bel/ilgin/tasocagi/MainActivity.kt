package tr.bel.ilgin.tasocagi

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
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
  private var modalOpen = false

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
    fun openServerSettings() {
      runOnUiThread {
        showServerModeDialog()
      }
    }

    @JavascriptInterface
    fun setModalOpen(isOpen: Boolean) {
      runOnUiThread {
        modalOpen = isOpen
        swipeRefresh.isEnabled = !isOpen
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
              // Fallback to next WhatsApp package or chooser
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

    WindowCompat.setDecorFitsSystemWindows(window, true)
    @Suppress("DEPRECATION")
    window.statusBarColor = Color.parseColor("#F8FAFC")
    WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = true

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(Color.parseColor("#F8FAFC"))
    }

    swipeRefresh = SwipeRefreshLayout(this).apply {
      setBackgroundColor(Color.parseColor("#F8FAFC"))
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
      // Use exact device viewport width so cards and modals never overflow horizontally
      settings.useWideViewPort = false
      settings.loadWithOverviewMode = false
      settings.setSupportZoom(false)
      settings.builtInZoomControls = false
      addJavascriptInterface(AndroidBridge(), "AndroidBridge")
      CookieManager.getInstance().setAcceptCookie(true)
      CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

      webChromeClient = WebChromeClient()
      webViewClient = object : WebViewClient() {
        override fun onPageFinished(view: WebView?, url: String?) {
          swipeRefresh.isRefreshing = false
          modalOpen = false
          swipeRefresh.isEnabled = true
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

      setDownloadListener { url, _, contentDisposition, mimeType, _ ->
        downloadAndShareReport(url, contentDisposition, mimeType)
      }
    }

    swipeRefresh.addView(webView)
    swipeRefresh.setOnChildScrollUpCallback { _, _ -> modalOpen || webView.scrollY > 0 }
    swipeRefresh.setOnRefreshListener { webView.reload() }

    root.addView(swipeRefresh)

    // Proper insets on Android 15 (API 35) edge-to-edge devices including IME keyboard (B2)
    ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
      v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      insets
    }

    setContentView(root)

    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        webView.evaluateJavascript("window.__handleAndroidBack ? window.__handleAndroidBack() : false") { result ->
          if (result != "true") {
            if (webView.canGoBack()) webView.goBack() else finish()
          }
        }
      }
    })

    val savedUrl = prefs.getString(KEY_SERVER_URL, "")
    if (savedUrl.isNullOrBlank()) {
      webView.loadUrl(LOCAL_ASSET_URL)
    } else {
      webView.loadUrl(savedUrl)
    }

    AppUpdater.checkForUpdate(this, silentIfUpToDate = true)
  }

  override fun onDestroy() {
    if (::webView.isInitialized) {
      (webView.parent as? android.view.ViewGroup)?.removeView(webView)
      webView.destroy()
    }
    super.onDestroy()
  }

  private fun showServerModeDialog() {
    if (isFinishing || isDestroyed) return
    val current = prefs.getString(KEY_SERVER_URL, "") ?: ""
    val input = EditText(this).apply {
      setText(current)
      hint = "Boş bırak = Cihaz İçi Mod • veya http://IP:5055"
      setPadding(36, 28, 36, 28)
    }
    AlertDialog.Builder(this)
      .setTitle("Bağlantı Modu / Sunucu")
      .setMessage("Sunucu adresiniz yoksa 'Cihaz İçi Mod' ile tüm özellikleri kullanabilirsiniz. Sunucunuz hazır olduğunda adresini buraya yazın:")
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
      var conn: HttpURLConnection? = null
      try {
        val outFile = File(cacheDir, fileName)
        conn = (URL(url).openConnection() as HttpURLConnection).apply {
          if (!cookie.isNullOrBlank()) setRequestProperty("Cookie", cookie)
          connectTimeout = 10000
          readTimeout = 20000
        }
        if (conn.responseCode != 200) {
          runOnUiThread {
            if (!isFinishing && !isDestroyed) {
              Toast.makeText(this, "Bu dosyayı indirme yetkiniz yok.", Toast.LENGTH_SHORT).show()
            }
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
          if (!isFinishing && !isDestroyed) {
            startActivity(Intent.createChooser(shareIntent, "WhatsApp veya uygulama ile paylaş"))
          }
        }
      } catch (_: Exception) {
        runOnUiThread {
          if (!isFinishing && !isDestroyed) {
            Toast.makeText(this, "Dosya indirilemedi.", Toast.LENGTH_SHORT).show()
          }
        }
      } finally {
        conn?.disconnect()
      }
    }.start()
  }
}
