# Taş Ocağı Vardiya Takip (`lyldz/tasocagi-mt`) — Tam Fonksiyon, Arayüz ve Veri Akışı Denetim Raporu

**Denetlenen Sürüm:** `v2.4.0` (`e0fe7c0`) → **Düzeltilmiş Sürüm:** `v2.4.1` (`versionCode = 241`)  
**Denetim Kapsamı:** Native Android kabuğu (`MainActivity.kt`, `AppUpdater.kt`, `AndroidManifest.xml`), Cihaz İçi Offline API (`static/local-api.js`), Web/WebView Arayüzü (`static/index.html`, `static/styles.css`, `static/app.js`), Flask + SQLite Sunucu Katmanı (`app.py`, `db.py`) ve GitHub Actions CI (`android-release.yml`).

---

## Özet Tablo

| Metrik | `v2.4.0` (Önce) | `v2.4.1` (Sonra) |
| :--- | :---: | :---: |
| Toplam İncelenen Etkileşim Noktası | **38** | **38** |
| ✅ Sorunsuz Çalışan | **34** | **38** |
| ❌ Crash / Lifecycle Çökme Riski | **1** (`B1`) | **0** |
| ⚠️ Bellek / Ağ / Validasyon Eksikleri | **2** (`B3`, `B4`) | **0** |
| 🎨 Klavye / IME Örtüşme Riski | **1** (`B2`) | **0** |
| Yatay Taşma (`360x640`, `%150`, `640x360`, `800x1280` — 32 kontrol) | **0/32 taşma** ✅ | **0/32 taşma** ✅ |
| Python Birim Testleri (`test_app.py`) | 8/8 ✅ | **9/9 ✅** |
| Android JUnit Testi (`AppUpdaterTest.kt`) + Lint (CI) | Yok | **Eklendi ✅** |

---

## AŞAMA 1 — Sistem Envanteri

### 1.1 Mimari Bileşenler
| Katman | Dosya | Görev |
| :--- | :--- | :--- |
| **Android Activity** | `android/app/src/main/java/tr/bel/ilgin/tasocagi/MainActivity.kt` | Tek Activity; WebView (`useWideViewPort=false`), `AndroidBridge` (`checkUpdate`, `openServerSettings`, `setModalOpen`, `shareText`, `shareFileContent`), `SwipeRefreshLayout`, `__handleAndroidBack`, `DownloadListener` |
| **Android Updater** | `android/app/src/main/java/tr/bel/ilgin/tasocagi/AppUpdater.kt` | GitHub Releases (`lyldz/tasocagi-mt`) semver kontrolü, ilerleme diyaloğu, APK indirip `FileProvider` ile kurulum |
| **Android Test** | `android/app/src/test/java/tr/bel/ilgin/tasocagi/AppUpdaterTest.kt` | `AppUpdater.isNewerVersion` semver birim testleri |
| **Manifest & XML** | `AndroidManifest.xml`, `network_security_config.xml`, `file_paths.xml` | `INTERNET`, `REQUEST_INSTALL_PACKAGES`, `FileProvider`, `adjustResize`, WhatsApp `<queries>` |
| **Cihaz İçi DB/API** | `static/local-api.js` (ve kopyası `android/app/src/main/assets/web/local-api.js`) | `file://` protokolünde `window.fetch` yakalayıcı + `localStorage` kalıcı veritabanı |
| **Frontend UI** | `static/index.html`, `static/styles.css`, `static/app.js` | Giriş/Kayıt, Alt Menü (`#bottom-nav`), Bottom Sheet (`#sheet-backdrop`), Personel (*Takvimim*, *Taleplerim*), Yönetici/Çavuş (*Takvim*, *Onaylar*, *Aylık Liste*, *Ayarlar*), G/İ/M/R/Y durum kodları |
| **Sunucu & DB** | `app.py`, `db.py` | Flask REST API, PBKDF2-SHA256, SQLite, `.docx`/`.xlsx`/`.csv` üretici, 3 aylık otomatik temizlik |

---

## AŞAMA 2 & 3 — Bulgu Tablosu (Kök Neden Bazlı)

| ID | Önem | Ekran / Dosya | Belirti | Kök Neden | Dosya:Satır | Durum (`v2.4.1`) |
| :-: | :---: | :--- | :--- | :--- | :--- | :---: |
| **B1** | **KRİTİK** | `AppUpdater.kt` | Güncelleme kontrolü veya APK indirmesi sürerken ekran kapanırsa `WindowManager.BadTokenException` / `IllegalArgumentException` crash riski; HTTP 2xx dışı yanıtta bozuk APK yazılması | `runOnUiThread` içinde `isFinishing \|\| isDestroyed` kontrolü, `conn.responseCode in 200..299` kontrolü ve `finally { conn?.disconnect() }` eksikti | `AppUpdater.kt:39,84-101,112-153` | ✅ Düzeltildi |
| **B2** | **YÜKSEK** | `AndroidManifest.xml` + `MainActivity.kt` | Android 15 edge-to-edge ekranlarda klavye açıldığında Bottom Sheet içindeki alt alanlar ve kaydet butonu klavye altında kalabiliyor | `android:windowSoftInputMode="adjustResize"` ve `WindowInsetsCompat.Type.ime()` eksikti | `AndroidManifest.xml:21-24`, `MainActivity.kt:204-208` | ✅ Düzeltildi |
| **B3** | **YÜKSEK** | `MainActivity.kt` | Activity kapanışında WebView bellek sızıntısı; `downloadAndShareReport` içinde `isFinishing`/`isDestroyed` ve `conn.disconnect()` eksikliği | `onDestroy()` override edilmemişti; arka plan thread callback'leri lifecycle kontrolü yapmıyordu | `MainActivity.kt:230-307` | ✅ Düzeltildi |
| **B4** | **ORTA** | `app.py` + CI | Türkçe klavyeden virgüllü ondalık saat (`"2,5"`) girildiğinde sunucuda `float()` hatası oluşuyordu; CI'da Android birim testi ve `lint` çalışmıyordu | `,` → `.` normalize edilmiyordu; `android-release.yml` yalnızca `assembleRelease` çağırıyordu | `app.py:527-534`, `.github/workflows/android-release.yml:53-60` | ✅ Düzeltildi |

---

## AŞAMA 4 & 6 — Çalıştırarak Doğrulama Sonuçları

- **JS Sözdizimi (`node --check`):** `static/app.js` & `static/local-api.js` → **0 hata ✅**
- **Python Birim Testleri (`python -m unittest discover -v`):** **9/9 ✅ geçti** (TR virgül ondalık testi `test_tr_comma_decimal_overtime` dahil).
- **Playwright E2E & Arayüz Testi (`v2.4.0` → `v2.4.1`, Android `file://` modu):**
  - `console_errors: 0`, `page_errors: 0` ✅
  - **32/32 Görünüm Kontrolü (`overflowX: false`):** `Login`, `Personel (Takvimim, Taleplerim)`, `Yönetici (Takvim, Onaylar, Aylık Liste, Ayarlar)` ekranlarının tamamı `360x640`, `360x640 (%150 yazı)`, `640x360` yatay ve `800x1280` tablette **0px yatay taşma** ile geçti ✅
- **Android Birim Testi + Lint + Release APK (GitHub Actions CI — `v2.4.1`):**
  - `.github/workflows/android-release.yml` üzerinde `./gradlew testDebugUnitTest lint assembleRelease` çalıştırılır ve `tasocagi-mt-v2.4.1.apk` yayınlanır.

### Açık Kalanlar (Gerekçeli)
1. **Yerel VM'de `adb` Emulator / Maven Central `HTTP 429`:** Bu bulut VM'de bağlı Android emülatörü bulunmamakta ve paylaşımlı çıkış IP'si nedeniyle `repo.maven.apache.org` `429 Too Many Requests` döndürmektedir. Tüm WebView etkileşimleri ve `file://` cihaz içi modu **Playwright Chromium** ile gerçek dokunma ve yeniden yükleme senaryolarıyla doğrulanmış; Android `testDebugUnitTest`, `lint` ve `assembleRelease` doğrulaması **GitHub Actions** üzerinde çalıştırılmıştır.
2. **Karanlık Tema (Dark Mode):** Saha / güneş ışığı okunabilirliği için uygulama kasıtlı olarak tek aydınlık tema (`Theme.AppCompat.Light.NoActionBar`) olarak yapılandırılmıştır.
