# Taş Ocağı Mesai & Vardiya Takip (`tasocagi-mt`) — Proje Rehberi & Mimari Dokümantasyonu

> **Son Güncelleme:** 2026-12-01 • **Aktif Sürüm:** `v2.6.2` (`versionCode = 262`) • **Ana Dal:** `main` (`c921256`)

---

## 1. Proje Ne Yapar? (Gerçek Mimari & Çalışma Mantığı)

**Taş Ocağı Mesai & Vardiya Takip**, **Ilgın Belediyesi Fen İşleri** bünyesindeki 20 kişilik taş ocağı ekibi (1 Yönetici, 1 Çavuş, 18 Personel — İŞKUR/Geçici/Kadrolu) için vardiya, fazla mesai, resmi tatil (`2x`), itiraz/onay, ay kapatma ve resmi Word/Excel/WhatsApp raporlama işlemlerini yöneten **Python Flask + SQLite REST API + Çevrimdışı WebView Android (Kotlin)** uygulamasıdır.

### Temel Çalışma Mantığı
1. **Çift Çalışma Kipi (Sunucu + Cihaz İçi Çevrimdışı Mod):**
   - **Sunucu Kipi:** `app.py` (Flask, 29 uç nokta) + `db.py` (SQLite, 6 tablo: `users`, `shifts`, `objections`, `month_closures`, `audit_logs`, `app_meta`). 11 haneli TC Kimlik No + 4 haneli PIN ile PBKDF2-SHA256 doğrulama ve 5 hatalı denemede 15 dakikalık kilit uygulanır.
   - **Cihaz İçi Çevrimdışı Demo Kipi (`file://`):** `static/local-api.js` (APK içinde `android/app/src/main/assets/web/`), `window.fetch` çağrılarını yakalayıp 20 kişilik tam veritabanını `localStorage` üzerinde çalıştırır; böylece Android APK sunucusuz da çalışır.
2. **Sıkı Rol Bazlı Gizlilik & İş Akışları:**
   - **Personel (`personel`):** Yalnızca kendi mesai özetini, kendi takvimini ve birlikte çalıştığı günlerdeki ekip arkadaşlarının *sadece adlarını* görür (başkasının saat/ücretini göremez). Doğrudan düzenleme veya rapor paylaşımı yapamaz; onay gerektiren **Mesai Bildir** veya **İtiraz Et** talebi gönderir.
   - **Yönetici & Çavuş (`yonetici`, `cavus`):** Günlük hızlı yoklama (`Herkesi Geldi İşaretle`, `Geldi/Gelmedi` geçişi → `İzin/Mazeret/Rapor/Yok` ile **366 güne kadar çoklu gün** girişi, hızlı seçim önayarları ve ilerleme çubuğu — `v2.6.1`/`v2.6.2`), notlu ortak itiraz çözümü, resmi `.docx`/`.xlsx`/`.csv` ve WhatsApp paylaşımı, yetki devri, denetim kaydı (`Önceki → Yeni`), ay kapatma (kilitleme) ve otomatik 3 aylık veri temizliği (`enforce_retention_policy`).
   - **Hava Durumu Kartı (`v2.6.0`):** Ana ekran üstünde sabit Ilgın/Konya (`38.2833, 31.9167`) Open-Meteo hava durumu kartı (30 dk `localStorage` önbellek + haftalık tahmin çekmecesi).
3. **Android Native Kabuğu (`MainActivity.kt`, `AppUpdater.kt`):**
   - `AndroidBridge`: `checkUpdate()`, `openServerSettings()`, `setModalOpen()`, `shareText()`, `shareFileContent()`.
   - `AppUpdater.kt`: `lyldz/tasocagi-mt` GitHub Releases üzerinden SemVer sürüm denetimi, canlı indirme ve `FileProvider` ile APK kurulumu.
   - Açık alanda güneş altında okunabilirlik için bilinçli olarak **tek Açık Tema** (`Theme.AppCompat.Light.NoActionBar`) kullanılır.

---

## 2. Klasör ve Dosya Yapısı

### A. Backend & Web Arayüzü
| Dosya / Klasör | Görev |
|---|---|
| `app.py` | Flask REST API (29 rota): kimlik doğrulama/kilit, vardiya CRUD/toplu giriş, itiraz/not/çözüm, ay kapatma, `.docx`/`.xlsx`/`.csv` raporları, 3 aylık temizlik, denetim kaydı, yetki devri, sürüm kontrolü (`APP_VERSION`). |
| `db.py` | SQLite şeması (6 tablo), PBKDF2-SHA256, TC maskeleme, denetim kaydı, `enforce_retention_policy`, `seed_admin_only` (canlı) & `seed_demo_data` (demo). |
| `test_app.py` | 16 Python `unittest` testi (kadro, gizlilik, onaylar, dışa aktarım, Türkçe virgüllü ondalık, kilit, NaN reddi, canlı mod kısıtları). |
| `static/{index.html,styles.css,app.js,local-api.js,icon.svg,manifest.json}` | Web/WebView arayüzü ve `file://` çevrimdışı API katmanı (`local-api.js`). |

### B. Android Uygulaması & CI/CD
| Dosya / Klasör | Görev |
|---|---|
| `android/app/src/main/assets/web/` | `static/*` klasörünün APK içine eşitlenmiş kopyası (0 fark). |
| `android/app/build.gradle.kts` | `tr.bel.ilgin.tasocagi`, `minSdk 24`, `targetSdk/compileSdk 35`, JDK 17, `v2.6.2` (`262`), `TASOCAGI_KEYSTORE_*` release imzası. |
| `android/app/src/main/AndroidManifest.xml` | `INTERNET`, `REQUEST_INSTALL_PACKAGES`, WhatsApp `<queries>`, `allowBackup="false"`, `adjustResize`, `FileProvider`, `network_security_config.xml`. |
| `MainActivity.kt` & `AppUpdater.kt` | WebView kabuğu, `AndroidBridge`, `SwipeRefreshLayout`, IME uyumu, paylaşım/indirme ve GitHub Releases güncelleyici. |
| `android/app/src/test/.../AppUpdaterTest.kt` | JUnit SemVer karşılaştırma testleri. |
| `docs/AUDIT_RAPORU.md` | v2.4.0 → v2.4.1 kapsamlı denetim raporu (38 etkileşim noktası, 32/32 taşma testi). |
| `.github/workflows/android-release.yml` | Python `unittest` (16/16) → `static/` → `assets/web/` eşitleme → Android unit test + lint + release APK → `v*` etiketinde GitHub Release. |

---

## 3. Tamamlanan Özellikler & Yapılacak İşler

### Tamamlananlar
- [x] 20 kişilik kadro, yetki devri, TC+PIN doğrulama + 5 deneme kilidi, canlı/demo kip ayrımı (`VARDIYA_DEMO_MODE=0`) ve sıkı personel gizliliği.
- [x] Resmi tatil `2x` hesabı, Türkçe virgüllü ondalık desteği (`"2,5"`), itiraz/onay akışı, `.docx`/`.xlsx`/`.csv`/WhatsApp raporlama, denetim kaydı, ay kapatma ve 3 aylık otomatik temizlik.
- [x] Çevrimdışı Android modu (`local-api.js`), uygulama içi GitHub güncelleyici, Open-Meteo Ilgın/Konya hava durumu kartı (`v2.6.0`), Geldi/Gelmedi + İzin/Mazeret/Rapor/Yok (`v2.6.1`) ve 366 güne kadar çoklu gün devamsızlık girişi (`v2.6.2`).

### Yarım Kalan / Yapılacak İşler
- [ ] **Canlı Sunucu Sertleştirmesi:** Canlı kurulumda `VARDIYA_DEMO_MODE=0` ve kalıcı `TASOCAGI_KEYSTORE_B64` gizli anahtarının doğrulanması.
- [ ] **CI Dinamik Sürüm Notları:** `.github/workflows/android-release.yml` içindeki sabit yedek etiket/gövde metinlerinin dinamikleştirilmesi.
- [ ] **R8 / Gerçek Cihaz UI Testi:** İstenirse R8 (`isMinifyEnabled = true`) etkinleştirilmesi ve fiziksel cihazda uçtan uca UI testi.

---

## 4. İleride Eklenecek Özellikler (Roadmap)
1. **v2.6.x:** Dinamik CI release notları ve ek Android/Python entegrasyon testleri.
2. **v2.7.0:** Aylık toplu özet grafikleri ve gelişmiş devamsızlık/izin filtreleri.
3. **v3.0.0:** Canlı sunucu + çevrimdışı kuyruk eşitleme (offline-first sync) desteği.

---

## 5. Dikkat Edilmesi Gereken Teknik Kısıtlar
- **4 Noktada Sürüm Eşitleme:** Sürüm yükseltirken `android/app/build.gradle.kts` (`versionCode`/`versionName`), `app.py` (`APP_VERSION`), `static/local-api.js` (`APP_VERSION`) ve `README.md` (ve `android-release.yml` yedek etiketi) birlikte güncellenmelidir.
- **Web ↔ Android Varlık & API Eşitliği:** `static/` altındaki her değişiklik `android/app/src/main/assets/web/` ile eşitlenmeli (`diff -rq` ile 0 fark); `app.py`'ye eklenen her yeni API uç noktası/davranış çevrimdışı APK bozulmasın diye `static/local-api.js` içine de birebir eklenmelidir.
- **Canlı Mod Güvenlik Değişkenleri:** `VARDIYA_DEMO_MODE=0` iken `VARDIYA_SECRET_KEY`, `VARDIYA_ADMIN_TC`, `VARDIYA_ADMIN_PIN` ve `VARDIYA_COOKIE_SECURE=1` zorunludur; açık `/api/register` kapalı kalır.
- **Veritabanı Test İzolasyonu & Tema:** Testlerde `db.DB_PATH` geçici dosyaya yönlendirilmelidir; canlı SQLite veritabanına dokunulmaz. Açık alan okunabilirliği için açıkça istenmedikçe koyu tema eklenmemelidir.
