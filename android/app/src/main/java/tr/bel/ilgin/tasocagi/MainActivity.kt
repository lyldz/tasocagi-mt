package tr.bel.ilgin.tasocagi

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.webkit.CookieManager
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
    private const val DEFAULT_SERVER_URL = "http://192.168.1.50:5055"
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(Color.parseColor("#F5F4F0"))
    }

    // Minimal native top bar for Server URL & In-App Update check
    val bar = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      setBackgroundColor(Color.parseColor("#0F4C81"))
      setPadding(28, 18, 28, 18)
      gravity = Gravity.CENTER_VERTICAL
    }
    val titleTv = TextView(this).apply {
      text = "Taş Ocağı Vardiya Takip  v${BuildConfig.VERSION_NAME}"
      setTextColor(Color.WHITE)
      textSize = 14f
      layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    val updateBtn = TextView(this).apply {
      text = "Güncelle"
      setTextColor(Color.parseColor("#FDE68A"))
      textSize = 13f
      setPadding(18, 8, 18, 8)
      setOnClickListener { AppUpdater.checkForUpdate(this@MainActivity, silentIfUpToDate = false) }
    }
    val serverBtn = TextView(this).apply {
      text = "Sunucu"
      setTextColor(Color.WHITE)
      textSize = 13f
      setPadding(18, 8, 8, 8)
      setOnClickListener { showServerUrlDialog() }
    }
    bar.addView(titleTv)
    bar.addView(updateBtn)
    bar.addView(serverBtn)

    swipeRefresh = SwipeRefreshLayout(this).apply {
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
      settings.useWideViewPort = true
      settings.loadWithOverviewMode = true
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
            Toast.makeText(
              this@MainActivity,
              "Sunucuya bağlanılamadı. Sağ üstten 'Sunucu' adresini kontrol edin.",
              Toast.LENGTH_LONG
            ).show()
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
    setContentView(root)

    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        if (webView.canGoBack()) webView.goBack() else finish()
      }
    })

    val savedUrl = prefs.getString(KEY_SERVER_URL, null)
    if (savedUrl.isNullOrBlank()) {
      showServerUrlDialog()
    } else {
      webView.loadUrl(savedUrl)
    }

    // Silent background update check on launch
    AppUpdater.checkForUpdate(this, silentIfUpToDate = true)
  }

  private fun showServerUrlDialog() {
    val current = prefs.getString(KEY_SERVER_URL, DEFAULT_SERVER_URL) ?: DEFAULT_SERVER_URL
    val input = EditText(this).apply {
      setText(current)
      hint = "Örn: http://192.168.1.50:5055"
      setPadding(36, 28, 36, 28)
    }
    AlertDialog.Builder(this)
      .setTitle("Vardiya Sunucu Adresi")
      .setMessage("Belediye / Taş Ocağı sunucu adresini giriniz:")
      .setView(input)
      .setPositiveButton("Bağlan") { _, _ ->
        val raw = input.text.toString().trim().trimEnd('/')
        val normalized = if (raw.startsWith("http://") || raw.startsWith("https://")) raw else "http://$raw"
        prefs.edit().putString(KEY_SERVER_URL, normalized).apply()
        webView.loadUrl(normalized)
      }
      .setNegativeButton("İptal", null)
      .show()
  }

  private fun downloadAndShareReport(url: String, contentDisposition: String?, mimeType: String?) {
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
