# Antigravity Proje Talimatları (tasocagi-mt)

- Her oturum başında ilk olarak `PROJE_REHBERI.md` dosyasını oku ve projenin mevcut durumunu buradan öğren.
- Yeni bir özellik eklendiğinde, sürüm yükseltildiğinde veya mimari değiştiğinde `PROJE_REHBERI.md` dosyasını güncel tut.
- `static/` altında yaptığın her değişikliği `android/app/src/main/assets/web/` ile eşitle (`diff -rq` ile 0 fark doğrula).
- `app.py` içine yeni bir REST uç noktası veya iş kuralı eklediğinde, çevrimdışı Android modu bozulmasın diye aynısını `static/local-api.js` içine de ekle.
- Sürüm yükseltirken `android/app/build.gradle.kts`, `app.py` (`APP_VERSION`), `static/local-api.js` (`APP_VERSION`) ve `README.md` dosyalarını birlikte güncelle.
- Test çalıştırırken (`python3 -m unittest test_app.py`) canlı SQLite veritabanına dokunma; açık alan okunabilirliği için istenmedikçe koyu tema ekleme.
