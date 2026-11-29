# Ilgın Belediyesi Fen İşleri — Taş Ocağı Vardiya Takip Uygulaması (v2.6.0)

Ilgın Belediyesi Fen İşleri bünyesindeki 20 kişilik taş ocağı kadrosu için geliştirilmiş vardiya, fazla mesai, bayram çarpanı, itiraz/onay, ay sonu kesimi ve resmi Word (`.docx`) / Excel (`.xlsx`) paylaşım uygulaması.

## Öne Çıkan Özellikler

- **20 Kişilik Kadro Yapısı**: 1 Yönetici (hem çalışan hem yönetici — **Lütfi Yıldız**), 1 Çavuş (hem çalışan hem çavuş) ve 18 Personel (İŞKUR / Geçici / Kadrolu renk etiketleriyle).
- **TC Kimlik No + 4 Haneli Sayısal Şifre (PIN)**: İlk girişte zorunlu TC, Ad Soyad, Doğum Tarihi, Telefon + 4 haneli şifre ile kayıt; hatalı TC'yi Yönetici düzeltebilir.
- **Personel Ekranı (Sade & Gizlilik Odaklı)**:
  - Büyük özet kart: *"Bu ay henüz fazla mesainiz yok"* veya *"Şu an bu ay ekstra X saat çalıştınız"*.
  - 6 ayda bir güncellenen mesai saat ücreti ve **Bayram/Resmi Tatil çarpanı (`2x`)** ile **kesintisiz** hesaplama.
  - Sadece kendi paneli ve kendi çalıştığı günlerde **birlikte gelen arkadaşlarının yalnızca isimleri** görünür (başkalarının saati, mesaisi veya ücreti görünmez).
  - Personel veri girişi yapamaz; **Mesai Bildir** veya **İtiraz Et** ile Yönetici ve Çavuş onayına gönderir. Onaylanmadan mesai eklenmez.
  - Personel için WhatsApp/dosya paylaşımı ve dışa aktarım kapalıdır.
- **Yönetici & Çavuş Ekranı**:
  - **Aktif Takvim & Hızlı Günlük Giriş**: Tek tıkla *"Herkesi Geldi İşaretle"* ve `+1/+2/+3/+4/Bayram/-1/İzin/Yok` butonları.
  - **Ortak Onay & İtiraz Yönetimi**: Her talep hem Yönetici hem Çavuş ekranına düşer; karşılıklı görüş notu eklenip ortak kararla onaylanır veya reddedilir.
  - **Word (`.docx`), Excel (`.xlsx`) ve WhatsApp Paylaşımı**: Belediye içi resmi aktarım için **TC Kimlik No, Ad Soyad, Tarih ve Toplam Saat** dökümü + imza bloğu.
  - **Değişiklik Kayıtları (Audit Log)**: Her değişiklik *Önceki → Yeni* şeklinde loglanır; yalnızca Yönetici ve Çavuş görebilir.
  - **Yönetici Yetki Devri**: Yönetici dilediği personele Çavuş (veri giriş/onay/paylaşım) yetkisi verebilir veya geri alabilir.
  - **Ay Sonu Kesimi & 3 Aylık Kayıt Politikası**: Ay kesildiğinde kilitlenir, yeni aya geçilir; 3 aydan eski kayıtlar otomatik silinir.
  - **Android APK + Uygulama İçi Güncelleyici (`v2.6.0`)**: GitHub Releases (`lyldz/tasocagi-mt`) üzerinden yeni sürüm kontrolü ve cihaz içi sunucusuz deneme modu.

## Sunucuda Çalıştırma

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Deneme modu açık (20 kişilik örnek kadro, varsayılan şifre: 1234, serbest kayıt açık)
python3 app.py

# Canlı ortam: örnek kadro YOK, serbest kayıt KAPALI. Yalnızca gerçek Yönetici ilk açılışta oluşturulur;
# diğer personeli Yönetici uygulamadan ekler.
VARDIYA_DEMO_MODE=0 \
VARDIYA_SECRET_KEY="uzun-gizli-anahtar" \
VARDIYA_ADMIN_TC="11 haneli TC" VARDIYA_ADMIN_PIN="4 haneli şifre" \
VARDIYA_COOKIE_SECURE=1 \
gunicorn -w 2 -b 0.0.0.0:5055 "app:app"
```

## Deneme Hesapları (yalnızca deneme modu, Şifre: `1234`)

- **Yönetici (Lütfi Yıldız)**: `10000000001`
- **Çavuş (Kemal Özkan)**: `10000000002`
- **Örnek Personel (Ahmet Yılmaz)**: `20000000101`


> Güvenlik: Aynı TC ile 5 hatalı girişten sonra hesap 15 dakika kilitlenir. Canlı modda `VARDIYA_SECRET_KEY` zorunludur. HTTPS kullanıyorsanız `VARDIYA_COOKIE_SECURE=1` ekleyin.
