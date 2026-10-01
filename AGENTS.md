# Bear Hunt March Optimizer — Proje Bağlamı

## Nerede

```
C:\Users\KEMAL\BearHunt-Optimizer\
```

Masaüstü kısayolu: `C:\Users\KEMAL\Desktop\Bear Hunt Optimizer.lnk`

## Ne

**Kingshot** mobil strateji oyununun **Ayı Avı (Bear Hunt / Rally)** etkinliği için geliştirilmiş
birlik dağıtım optimizasyon aracı. Piyade / Süvari / Okçu birliklerini, verilen yürüyüş sayısı
ve kapasite sınırları dahilinde maksimum okçu önceliğiyle eşit dağıtan deterministik bir web
uygulamasıdır.

## Dosya Yapısı

| Dosya | Açıklama |
|---|---|
| `index.html` | Uygulamanın tamamı — tek dosya, sıfır harici bağımlılık (~150 KB) |
| `test_optimizer.py` | Python regresyon + stres testleri (13 test + 1.000 rastgele) |
| `test_optimizer.js` | Node.js test paketi (aynı testler) |
| `audit_brute_force.py` | Kaba kuvvetle doğrulama betiği |
| `analyze_adversarial.py` | Adversarial test analizi |
| `README.md` | Algoritma dokümantasyonu |

## Temel Teknik Detaylar

- **Algoritma:** Gale-Ryser ikili matris apportionment — yuvarlama kaybı sıfır, birlik sızıntısı sıfır
- **Strateji Modu:** Okçu oranı ≤ %33.33 → Dengeli Dağıtım; > %33.33 → Okçu Önceliği
- **Per-march capacity:** `customCapacities` array ile destekleniyor (UI'da checkbox: "Bireysel Yürüyüş Kapasitelerini Özelleştir")
- **Dil:** TR / EN toggle (localStorage'da saklanır)
- **Veri saklama:** Tüm ayarlar localStorage'da

## Kullanıcının Mevcut Durumu

- **Oyuncu:** Kingshot, ittifak rally joiner
- **Mevcut yürüyüşler:** 5 (VIP ile 6'ya çıktı)
- **Hero düzeni:** Chenko / Amane / Yeonwoo / Hilde / No Hero (5. yürüyüş herosuz = 71.800 kapasite)
- **Aktif preset:** "★ Mevcut Düzen (4×80K + 71.8K)"
- **Rekor hasar:** ~789M; 6. march açıldıktan sonra geçici düşüş yaşandı
- **Temel sorun:** 5. march herosuz olduğu için kapasitesi 71.800 — ittifak hero kuralları nedeniyle rastgele hero eklenemiyor

## Yerel Sunucu ile Açma (Playwright / tarayıcı testleri için)

```powershell
python -m http.server 8765 --directory "C:\Users\KEMAL\BearHunt-Optimizer"
# Ardından: http://localhost:8765/index.html
```

## Test Komutları

```powershell
python "C:\Users\KEMAL\BearHunt-Optimizer\test_optimizer.py"
node "C:\Users\KEMAL\BearHunt-Optimizer\test_optimizer.js"
```

## Geliştirme Notları

- Tüm kod `index.html` içindedir; CSS, HTML ve JavaScript ayrılmamıştır
- `optimizeMarches()` fonksiyonu satır ~2138'de başlar
- `customCapacities` parametresi zaten mevcut — her march için farklı kapasite destekleniyor
- UI değişiklikleri yapılırken hem TR hem EN i18n dictionary'sine (`i18n` objesi) ekleme yapılmalı
- `localStorage` key'i `bearHuntOptimizerState` — preset'ler de burada saklanır
