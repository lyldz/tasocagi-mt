# GitHub Copilot Çalışma ve Kodlama Kuralları

Bu repodaki tüm issue çözümleri ve Pull Request (PR) değişiklikleri aşağıdaki kurallara kesin olarak uymalıdır.

## 1. Proje Özeti ve Mimari (Repoya Özel)
- **Proje Amacı:** Ilgın Belediyesi Fen İşleri taş ocağı ekibi için rol tabanlı (Yönetici, Çavuş, Personel) günlük yoklama, fazla/eksik mesai, onay/itiraz, ay sonu kesimi ve Word/Excel/WhatsApp puantaj raporlama uygulaması (Web + Android).
- **Teknoloji Yığını:** Python 3.12 + Flask 3 + Gunicorn + SQLite + openpyxl + python-docx (sunucu); Vanilla HTML + CSS + JavaScript (`static/`, cihaz içi mod için `local-api.js`); Kotlin + Android WebView + AndroidX + Gradle / AGP 9.0.1 (Android kabuğu).
- **Mimari Desen:** İstemci-Sunucu ve WebView tabanlı hibrit mimari; aynı statik web arayüzü (`static/`) hem Flask REST API'ye (`app.py`, `db.py`) bağlanabilir hem de Android WebView içinde `local-api.js` ile cihaz içi (sunucusuz) çalışabilir.
- **Kritik Dizinler:**
  - `app.py`, `db.py` — Flask REST API, rol/gizlilik kuralları, Word/Excel dışa aktarım ve SQLite veri katmanı
  - `static/` — Web ve Android WebView ortak arayüz dosyaları (`index.html`, `app.js`, `local-api.js`, `styles.css`)
  - `android/app/src/` — Kotlin WebView kabuğu, uygulama içi güncelleyici ve Android birim testleri
  - `test_app.py` ve `.github/workflows/` — Python `unittest` testleri ve GitHub Actions APK derleme/yayınlama iş akışı

## 2. Issue Sözleşmesi ve Kapsam Kuralları
Bu repodaki issue'lar standart bir teknik reçete formatıyla açılır. Kodlamaya başlamadan önce issue'nun tamamını oku ve şu kurallara uy:
1. **Planı Takip Et:** Issue içindeki **"Uygulama Planı"** adımlarını belirtilen dosya yolları üzerinde sırayla uygula.
2. **Sınırları İhlal Etme:** **"Dokunulmaması Gereken Alanlar"** bölümünde listelenen dosya, modül ve davranışlara kesinlikle dokunma.
3. **Gereksiz Refactor Yasağı:** İlgili issue kapsamı dışındaki dosyalarda kod temizliği, yeniden adlandırma, import sıralama veya formatlama değişikliği yapma; `git diff` yalnızca istenen değişikliği içermelidir.
4. **Belirsizlik Durumu:** Issue'daki bir dosya yolu veya sembol mevcut kod tabanıyla uyuşmuyorsa tahmini bir çözüm uydurma; PR veya issue yorumunda uyumsuzluğu açıkça raporla.

## 3. Kod Stili ve Dil Kuralları
- **Kod Dili:** Değişken, fonksiyon, sınıf, dosya adları ve teknik kod içi yorumlar **İngilizce** yazılır.
- **Kullanıcı Arayüzü (UI) Dili:** Uygulama içi metinler, hata mesajları ve kullanıcıya görünen etiketler **Türkçe** yazılır (aksi issue'da belirtilmedikçe). Mevcut metin kaynakları (`strings.xml`, `i18n` vb.) varsa sabit metin (hardcoded string) yazmak yerine bunları kullan.
- **Mevcut Desene Uyum:** Yeni bir mimari yaklaşım getirmek yerine dosyanın ve projenin mevcut adlandırma, durum yönetimi (state management) ve stil alışkanlıklarını koru.
- **Hata ve Uç Durum Yönetimi:** Boş veri, `null`, ağ kopması ve geçersiz kullanıcı girdisi gibi uç durumları sessizce yutma; güvenli varsayılanlarla veya anlamlı hata yakalama ile yönet.
- **Ölü Kod Bırakma:** Kullanılmayan import, yorum satırına alınmış eski kod bloğu veya geçici debug logları bırakma.

## 4. Bağımlılık ve Güvenlik Kuralları
- **Yeni Paket Yasağı:** Issue metninde açıkça onaylanmadıkça yeni harici kütüphane, SDK veya bağımlılık ekleme.
- **Gizli Bilgi Koruması:** API anahtarı, token, şifre, sunucu IP'si veya `.env` içeriğini asla koda gömme ve repoya ekleme.
- **Derleme Çıktıları:** Build artifaktlarını (`.apk`, `dist/`, `node_modules/`, `__pycache__/`, `.gradle/` vb.) commit etme.

## 5. Derleme, Lint ve Test Komutları
PR açmadan önce ilgili komutları çalıştır ve hatasız tamamlandığını doğrula (issue içinde özel bir **"Doğrulama Komutları"** bölümü varsa öncelik onundur):

```bash
# Python sunucu testleri:
python -m unittest discover -v

# Web varlıklarını kopyalayıp Android test, lint ve debug APK derleme:
mkdir -p android/app/src/main/assets/web && cp -r static/* android/app/src/main/assets/web/ && cd android && ./gradlew testDebugUnitTest lint assembleDebug
```

## 6. Pull Request ve Raporlama Kuralları
- Değişiklikleri doğrudan `main` dalına değil, yeni bir branch üzerinden Pull Request olarak gönder.
- PR açıklamasını **Türkçe** yaz ve aşağıdaki şablonu kullan:
  - **Özet:** Yapılan değişikliğin 2-3 maddelik net özeti ve ilgili issue bağlantısı (`Closes #ISSUE_NO`).
  - **Değişen Dosyalar:** Dokunulan her dosyanın ve yapılan işlemin tek satırlık listesi.
  - **Kabul Kriterleri Kontrolü:** Issue'daki her kabul kriterinin karşılandığına dair kısa teyit.
  - **Doğrulama Çıktısı:** Çalıştırılan build/lint/test komutları ve sonuçları (ortam kısıtı nedeniyle çalıştırılamayan komut varsa açıkça belirt).
