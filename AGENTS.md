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
- **Ralli Lideri Düşümü:** "Ayı Rallisi Açıyorum (Ralli Lideri Yürüyüşü)" toggle'ı. Açılan ralliye ayrılan değişken birlikler (10/10/80 veya elle girilen Piyade/Süvari/Okçu) toplam ordudan düşülür, kalan birlikler joiner yürüyüşlerine Gale-Ryser ile paylaştırılır. Sonuç ekranında özel altın rengi Lider Kartı ve Discord formatı desteği mevcuttur.

## Kullanıcının Mevcut Durumu

- **Oyuncu:** Kingshot, hem ittifak rally joiner hem rally leader (Ayı rallisi açıcı)
- **Mevcut yürüyüşler:** 5 (VIP ile 6'ya çıktı)
- **Hero düzeni:** Chenko / Amane / Yeonwoo / Hilde / Margot / No Hero (1.-4. yürüyüşler = 80.000, 5. yürüyüş Margot = 90.000, 6. yürüyüş herosuz = 71.800 kapasite)
- **Aktif preset'ler:**
  - "★ S4 Katılımcı (6Y • 2/8/90 Süvari Öncelikli)"
  - "★ Mevcut Düzen (5Y: 4×80K + 90K)"
  - "★ Mevcut Düzen (6Y: 4×80K + 90K + 71.8K)"
  - "★ Ayı Lideri (Ralli Açılışı + 6Y: 4×80K + 90K + 71.8K)"
- **S4 Süvari Önceliği:** Piyade ayı avında katılımcı olarak düşük hasar verdiği için `CAVALRY_PRIORITY` + `TOTAL_PERCENT` (%2 veya %1 toplam yürüyüş piyade güvencesi, opsiyonel %90 okçu tavanı) ile tüm süvariler öncelikli konuşlandırılır; `NONE` (%0) modu da dahil tüm modlar doğrulandı.
- **Rekor hasar:** ~789M; ralli açarak yüksek hasar veriyor
- **Ralli açılışı:** Değişken ralli lideri kapasitesi (varsayılan 131.520 veya kullanıcının o an girdiği herhangi bir sayı; 10/10/80 kuralı ile anlık çift yönlü senkronize edilir, istenirse birlik sayıları tek tek de elle girilebilir). Açılan ralli ordudan düşülür ve kalan birliklerle 6 yürüyüş doldurulur.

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
