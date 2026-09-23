# Bear Hunt March Optimizer (Ayı Avı Yürüyüş Optimize Edici)

Kingshot Ayı Avı (Bear Hunt) etkinliği için özel olarak geliştirilmiş, mobil öncelikli, bağımsız ve deterministik tamsayı optimizasyonlu birlik dağıtım web uygulaması.

---

## 📌 Özellikler ve Temel Strateji

1. **Dinamik Yürüyüş Kapasitesi**:
   - `Kapasite = Yürüyüş Sayısı × Yürüyüş Başına Maksimum Birlik`
   - Hiçbir 80.000 veya 5 yürüyüş varsayımı sabit kodlanmamıştır. Her türlü yürüyüş adedi (1-10) ve sınır (80k, 100k vb.) dinamik olarak hesaplanır.

2. **Sürekli Tahsis ve Strateji Eşiği**:
   - Strateji Eşiği: Toplam yürüyüş kapasitesinin **%33.33'ü** (Gelişmiş ayarlardan değiştirilebilir). Bu eşik yapay bir kırılma değil, oyuncunun ordusunun gelişim durumunu gösteren bir **strateji göstergesidir**.
   - Dağıtım formülü eşiğin altında ve üstünde süreklidir: Kullanılabilir tüm okçular önce yürüyüşlere eşit olarak paylaştırılır; kalan kapasite Piyade ve Süvari ile doldurulur.

3. **Gelişmiş Piyade / Süvari (Okçu Dışı) Kuralı**:
   - Okçular yerleştirildikten sonra kalan kapasite için öncelikli hedef **50/50 Piyade / Süvari** dağılımıdır.
   - Her iki birlik havuzu da kalan kapasitenin yarısını karşılayabiliyorsa eşit (50/50) bölünür (Örn. 500k P / 250k S / 240k O $\rightarrow$ 80k P + 80k S = temiz 20/20/60 oluşumu).
   - Birlik türlerinden birinin stoğu %50 hedefinin altındaysa, o **kıt birlik türünün TAMAMI konuşlandırılır** (0 yedek kalır); kalan tüm açık diğer tür ile tamamlanır (Örn. 1M P / 1K S / 150K O $\rightarrow$ 1.000 Süvarinin tamamı savaşa dahil edilir, 0 Süvari yedeği kalır).

4. **10/10/80 Doğal Bir Referanstır, Zorunlu Kural Değildir**:
   - 10/10/80 oranı okçuların toplam yürüyüş kapasitesinin %80'ine ulaştığı ve yeterli piyade/süvari bulunduğu durumda kendiliğinden oluşan doğal bir sonuçtur.
   - Uygulama okçu sayınız arttıkça (örn. 50% -> 60% -> 70% -> 80%) kademeli olarak yürüyüşlerdeki okçu yoğunluğunu artırır.

5. **Kusursuz Tamsayı Tahsisi (Integer Apportionment)**:
   - Kesirli birlik veya yuvarlama hatası yüzünden dışarıda kalan okçu olmaz.
   - Gale-Ryser ikili matris dağıtımı ile yürüyüşler arasındaki fark daima $\le 1$ olacak şekilde eşitlenir.
   - İç doğrulama sistemi toplamların tam eşleştiğini doğrular.

6. **Arayüz ve Kullanıcı Deneyimi**:
   - Android cihazlara uygun büyük dokunma hedefleri (min 48px).
   - `inputmode="numeric"` ile anında sayı klavyesi.
   - Canlı hesaplama (sayfa yenileme yok).
   - Her yürüyüş için kahraman etiketi düzenleme (Chenko, Amane, Yeonwoo, Hilde vb.).
   - Tek tıkla bireysel yürüyüş veya "Tüm Yürüyüşleri Kopyala" (panoya kopyalama).
   - Yerel hafıza (`localStorage`) ile verileri ve özel hazır ayarları hatırlama.
   - Tek tıkla İngilizce / Türkçe (TR / EN) dil değişimi.
   - Tamamen bağımsız tek dosya (`index.html`) — sıfır CDN, sıfır harici kütüphane, %100 çevrimdışı çalışır.

---

## 🚀 Çalıştırma

`index.html` dosyasını herhangi bir modern tarayıcıda (Chrome, Edge, Firefox, Android Chrome) çift tıklayarak doğrudan açabilirsiniz:

```text
file:///C:/Users/KEMAL/BearHunt-Optimizer/index.html
```

---

## 🧪 Test Dosyaları ve Otomasyon

Codebase içinde iki adet test çalıştırıcı bulunur:

1. **Python Regresyon ve Adversarial Test Paketi**:
   ```powershell
   python test_optimizer.py
   ```
2. **Node.js Regresyon ve Adversarial Test Paketi**:
   ```powershell
   node test_optimizer.js
   ```
3. **Tarayıcı İçi Doğrulama**:
   Arayüzün en altındaki *"Self-Verification & Regression Test Runner"* panelinden *"Run All Regression Tests"* butonuna tıklayarak A'dan M'ye 13 temel test senaryosunu, 100 rastgele stres testini ve 5 hedefli adversarial testi canlı olarak tarayıcı içinde doğrulayabilirsiniz.
