<div align="center">

<img src="static/icon.svg" alt="Taş Ocağı Takip logosu" width="112" height="112">

# Taş Ocağı Vardiya Takip

**Ilgın Belediyesi Fen İşleri taş ocağı ekibi için vardiya, fazla mesai ve aylık puantaj takip uygulaması (Android + Web).**

[![Son sürüm](https://img.shields.io/github/v/release/lyldz/tasocagi-mt?label=s%C3%BCr%C3%BCm)](https://github.com/lyldz/tasocagi-mt/releases/latest)
[![Derleme](https://github.com/lyldz/tasocagi-mt/actions/workflows/android-release.yml/badge.svg)](https://github.com/lyldz/tasocagi-mt/actions/workflows/android-release.yml)
![Platform](https://img.shields.io/badge/platform-Android%207.0%2B%20%7C%20Web-3DDC84?logo=android&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.x-000000?logo=flask&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-Android-7F52FF?logo=kotlin&logoColor=white)

</div>

---

## Genel Bakış

Uygulama, 20 kişilik bir taş ocağı kadrosunun (1 Yönetici, 1 Çavuş, 18 Personel) günlük yoklama, fazla/eksik mesai, itiraz/onay ve ay sonu kesimi işlerini tek yerde toplar; belediye içi aktarım için Word, Excel ve WhatsApp çıktısı üretir.

| Rol | Ne yapar? |
|---|---|
| **Personel** | Kendi mesaisini ve takvimini görür, mesai bildirir veya itiraz eder. |
| **Çavuş** | Günlük yoklama ve mesai girer, talepleri sonuçlandırır, rapor paylaşır, kayıtları inceler. |
| **Yönetici** | Çavuşun yaptıklarına ek olarak kadroyu, yetkileri, mesai ücretini ve ay sonu kesimini yönetir. |

### Ekran Görüntüleri

<!-- Ekran görüntüsü buraya eklenecek -->

## Özellikler

### Giriş ve güvenlik

- 11 haneli TC Kimlik No + 4 haneli sayısal şifre (PIN) ile giriş; kullanıcı kendi şifresini değiştirebilir.
- Sunucu modunda parolalar PBKDF2-SHA256 ile özetlenerek saklanır.
- Sunucu modunda aynı TC ile 5 hatalı girişten sonra hesap 15 dakika kilitlenir.
- Deneme modunda ilk kayıt (TC, ad soyad, doğum tarihi, telefon, PIN) açıktır; canlı modda kapalıdır.

### Personel ekranı

- Büyük aylık mesai özeti: normal, bayram/tatil, eksik mesai ve tahmini brüt tutar.
- Takvim ve liste görünümü.
- Gizlilik: yalnızca kendi kayıtları ve kendi çalıştığı günlerde gelen arkadaşlarının **isimleri** görünür; başkalarının saati, mesaisi veya ücreti görünmez.
- **Mesai Bildir** ve **İtiraz Et**: talep onaylanmadan takvime işlenmez.
- Veri girişi ve dışa aktarım kapalıdır.

### Yönetici ve Çavuş ekranı

- Günlük yoklama: *Tümünü Geldi (G)*, eksik giriş hatırlatması, Geldi/Gelmedi anahtarı, hızlı mesai saatleri, eksik mesai ve bayram/resmi tatil seçimi.
- Durum kodları: **G** (Geldi), **İ** (İzin), **M** (Mazeret), **R** (Rapor), **Y** (Yok).
- İzin, mazeret ve rapor için 366 güne kadar çok günlük giriş.
- Ortak onay ekranı: Yönetici ve Çavuş görüş notu ekler; reddederken açıklama zorunludur.
- Değişiklik kayıtları (audit log): kim, neyi, *önceki → yeni* değer olarak.

### Mesai, ay sonu ve kadro

- Saatlik mesai ücreti ve bayram/tatil çarpanı (varsayılan `2x`, 1,0–5,0 arası) Yönetici tarafından güncellenir.
- Virgüllü saat girişi (`2,5`) desteklenir.
- Ay sonu kesimi (yalnızca Yönetici): kesilen ay kilitlenir ve sonraki aya geçilir.
- Saklama politikası: bulunulan ay ve önceki 2 ay tutulur; daha eski kayıtlar sunucu modunda otomatik silinir (cihaz içi modda temizlik elle başlatılır).
- Personel ekleme/düzenleme, pasife alma, TC düzeltme, Çavuş yetkisi verme/geri alma (yalnızca Yönetici).
- İstihdam türü renk etiketleri (kadrolu, İŞKUR, geçici vb.).

### Raporlama ve paylaşım

| Çıktı | Sunucu modu | Cihaz içi mod (APK) |
|---|---|---|
| Word | `.docx` (TC, ad soyad, tarih, saat ve imza bloğu) | HTML tabanlı `.doc` özet tablo |
| Excel | `.xlsx` (aylık özet + tarih bazlı liste) | `.csv` özet |
| WhatsApp | Metin özeti | Metin özeti |

Sunucu API'si ayrıca aylık özet için `.csv` ucu sunar.

### Android uygulaması

- Sunucu olmadan çalışan **cihaz içi mod** veya girilen sunucu adresine bağlanan **sunucu modu**.
- GitHub Releases üzerinden uygulama içi güncelleme (APK indirip kurma).
- Aşağı çekerek yenileme ve geri tuşu desteği.
- Açık alanda okunabilirlik için yalnızca açık tema.

### Hava durumu

- Ilgın/Konya için [Open-Meteo](https://open-meteo.com/) hava durumu kartı ve haftalık tahmin (30 dakikalık önbellek).

## Teknoloji Yığını ve Mimari

| Katman | Teknoloji |
|---|---|
| Sunucu | Python, Flask 3, Gunicorn |
| Veritabanı | SQLite |
| Raporlar | openpyxl, python-docx |
| Arayüz | HTML, CSS, JavaScript (framework ve derleme adımı yok) |
| Android | Kotlin, WebView, AndroidX; Android Gradle Plugin 9.0.1, Gradle 9.1.0 |
| CI/CD | GitHub Actions |

```mermaid
flowchart LR
    UI["Web arayüzü<br/>static/"]

    subgraph APK["Android uygulaması"]
        Shell["Kotlin WebView kabuğu"]
        Local["local-api.js<br/>localStorage"]
    end

    subgraph Server["Sunucu modu"]
        API["Flask REST API<br/>app.py"]
        DB[("SQLite<br/>db.py")]
    end

    Shell --> UI
    UI -- "file:// (cihaz içi mod)" --> Local
    UI -- "HTTP(S) /api" --> API
    API --> DB
    UI --> Meteo["Open-Meteo"]
    Shell --> GH["GitHub Releases"]
    API --> GH
```

```text
tasocagi-mt/
├── app.py                  # Flask REST API
├── db.py                   # SQLite şeması, parola özeti, saklama politikası
├── test_app.py             # Python birim testleri
├── requirements.txt
├── static/                 # Web arayüzü + cihaz içi API (local-api.js)
├── android/
│   └── app/src/main/
│       ├── assets/web/     # static/ klasörünün APK içindeki kopyası
│       └── java/           # MainActivity.kt, AppUpdater.kt
├── docs/AUDIT_RAPORU.md    # v2.4.1 denetim raporu
├── PROJE_REHBERI.md        # Mimari ve proje rehberi
└── .github/workflows/      # Test, APK derleme ve yayın
```

## Kurulum

### Android (hazır APK)

[Releases](https://github.com/lyldz/tasocagi-mt/releases/latest) sayfasından APK dosyasını indirip kurun (Android 7.0 / API 24 ve üzeri). Uygulama cihaz içi modda açılır; sunucu gerekmez.

> [!NOTE]
> Cihaz içi mod örnek kadroyla başlar ve verileri yalnızca o cihazda tutar; sunucuyla eşitleme yoktur. Bu mod deneme amaçlıdır: şifreler `localStorage` içinde düz metin tutulur ve giriş kilidi yoktur.

### Sunucu

**Önkoşullar:** Python 3.10+ (CI'da 3.12 kullanılır), `pip`, Git. Gunicorn adımı Linux benzeri bir ortam gerektirir.

```bash
git clone https://github.com/lyldz/tasocagi-mt.git
cd tasocagi-mt
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

#### Deneme modu (varsayılan)

```bash
python3 app.py
```

Uygulama `http://localhost:5055` adresinde açılır; 20 kişilik örnek kadro oluşturulur ve serbest kayıt açıktır.

> [!WARNING]
> Deneme modu herkesin bildiği şifrelerle çalışır ve `python3 app.py` tüm ağ arayüzlerini dinler. Gerçek veri girmeyin, internete açmayın.

#### Canlı mod

Örnek kadro oluşturulmaz ve serbest kayıt kapalıdır. İlk açılışta yalnızca Yönetici oluşturulur; diğer personeli Yönetici uygulamadan ekler.

```bash
VARDIYA_DEMO_MODE=0 \
VARDIYA_SECRET_KEY="your-long-random-secret" \
VARDIYA_ADMIN_TC="11-haneli-tc" \
VARDIYA_ADMIN_PIN="4-haneli-pin" \
VARDIYA_ADMIN_NAME="Ad Soyad" \
VARDIYA_COOKIE_SECURE=1 \
gunicorn -w 2 -b 0.0.0.0:5055 "app:app"
```

> [!IMPORTANT]
> `VARDIYA_COOKIE_SECURE=1` yalnızca HTTPS arkasında kullanılmalıdır; düz HTTP'de oturum çerezi gönderilmez. Giriş kilidi sayacı süreç belleğinde tutulur: birden fazla Gunicorn işçisinde her işçi ayrı sayar, yeniden başlatmada sıfırlanır.

### Ortam değişkenleri

| Değişken | Zorunlu mu? | Açıklama | Örnek Değer |
|---|---|---|---|
| `VARDIYA_DEMO_MODE` | Hayır (varsayılan `1`) | `1` deneme modu, `0` canlı mod | `0` |
| `VARDIYA_SECRET_KEY` | Canlı modda evet | Oturum imzalama anahtarı | `your-long-random-secret` |
| `VARDIYA_ADMIN_TC` | Canlı modda ilk kurulumda evet | İlk Yöneticinin 11 haneli TC numarası | `11-haneli-tc` |
| `VARDIYA_ADMIN_PIN` | Canlı modda ilk kurulumda evet | İlk Yöneticinin 4 haneli şifresi | `4-haneli-pin` |
| `VARDIYA_ADMIN_NAME` | Hayır | İlk Yöneticinin adı; canlı kurulumda verin | `Ad Soyad` |
| `VARDIYA_COOKIE_SECURE` | Hayır (varsayılan `0`) | HTTPS için `Secure` çerez | `1` |
| `VARDIYA_DB_PATH` | Hayır (varsayılan `data/vardiya.db`) | SQLite dosyasının yolu | `/path/to/vardiya.db` |
| `VARDIYA_GITHUB_REPO` | Hayır | Sunucunun güncelleme denetlediği depo | `owner/repo` |
| `PORT` | Hayır (varsayılan `5055`) | Yalnızca `python3 app.py` için port | `5055` |

### Android'i kaynaktan derleme

**Önkoşullar:** JDK 17, Android SDK (API 35). Gradle 9.1.0, depodaki wrapper ile indirilir.

```bash
# Depo kök dizininde: web arayüzünü APK varlıklarıyla eşitleyin
cp -r static/* android/app/src/main/assets/web/

cd android
./gradlew testDebugUnitTest lint assembleRelease
```

APK `android/app/build/outputs/apk/release/app-release.apk` yolunda oluşur.

Release imzası için aşağıdaki değişkenler kullanılır. `TASOCAGI_KEYSTORE_PATH` boşsa APK **debug anahtarıyla** imzalanır.

| Değişken | Zorunlu mu? | Açıklama | Örnek Değer |
|---|---|---|---|
| `TASOCAGI_KEYSTORE_PATH` | Hayır | Keystore dosyasının yolu | `/path/to/release.jks` |
| `TASOCAGI_KEYSTORE_PASS` | Keystore verilirse evet | Keystore parolası | `your-keystore-password` |
| `TASOCAGI_KEY_ALIAS` | Keystore verilirse evet | Anahtar takma adı | `your-key-alias` |
| `TASOCAGI_KEY_PASS` | Keystore verilirse evet | Anahtar parolası | `your-key-password` |

> [!NOTE]
> GitHub Actions'ta keystore, `TASOCAGI_KEYSTORE_B64` adlı gizli değişkenden (base64) çözülür.

## Kullanım ve Yapılandırma

### Deneme hesapları

Yalnızca deneme modunda ve cihaz içi modda geçerlidir. Şifre: `1234`. Giriş ekranındaki tek tıkla test girişi de kullanılabilir.

| Rol | TC Kimlik No (sahte) |
|---|---|
| Yönetici | `10000000001` |
| Çavuş | `10000000002` |
| Örnek Personel | `20000000101` |

### Android'i sunucuya bağlama

Profil menüsünde **Sunucu / Bağlantı Modu** ekranını açın ve sunucu adresini yazın (ör. `https://your-server.example`). Alanı boş bırakmak veya **Cihaz İçi Mod**'u seçmek yerel moda döndürür. Sunucuya ulaşılamazsa uygulama cihaz içi moda geçer.

### Testler

```bash
python3 -m unittest discover -v
```

Testler geçici bir SQLite dosyası kullanır. Android birim testleri için `android/` içinde `./gradlew testDebugUnitTest` çalıştırın.

### Yayın akışı

`main` dalına gönderimde GitHub Actions testleri çalıştırır ve APK derler. `v*` etiketi gönderildiğinde APK, GitHub Release olarak yayınlanır.

### Geliştirme notları

- `static/` altındaki her değişiklik `android/app/src/main/assets/web/` ile eşitlenmelidir.
- `app.py`'ye eklenen uç nokta veya iş kuralı, cihaz içi mod için `static/local-api.js`'e de eklenmelidir.
- Sürüm yükseltirken `android/app/build.gradle.kts`, `app.py` ve `static/local-api.js` (`APP_VERSION`), iş akışındaki yedek etiket ve belgeler birlikte güncellenmelidir.

## Yol Haritası

[`PROJE_REHBERI.md`](PROJE_REHBERI.md) dosyasında belgelenen planlar:

| Sürüm | Plan |
|---|---|
| v2.6.x | Dinamik CI sürüm notları, ek Android/Python entegrasyon testleri |
| v2.7.0 | Aylık toplu özet grafikleri, gelişmiş devamsızlık/izin filtreleri |
| v3.0.0 | Canlı sunucu + çevrimdışı kuyruk eşitleme (offline-first sync) |

## Lisans

Lisans belirtilmemiş. Depoda bir `LICENSE` dosyası bulunmamaktadır.
