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

3. **Gelişmiş Piyade / Süvari (Okçu Dışı) Kuralı & S4 Süvari Önceliği**:
   - Okçular yerleştirildikten sonra kalan kapasite için iki mod bulunur:
     - **S4 Süvari Öncelikli (Varsayılan Arayüz Modu)**: Piyadeyi toplam yürüyüşün minimum **%2** (2/8/90 hedefi) veya **%1** (1/9/90 hedefi) seviyesinde tutar (veya yürüyüş başı 1 piyade / %0 piyade); kalan TÜM kontenjanı öncelikle **Süvari** ile doldurarak mümkün olan tüm süvarileri savaşa sokar. Süvari stoğu biterse kalan açık Piyade ile tamamlanır. İsteğe bağlı *%90 Okçu Tavanı* ile Okçu > %90 durumunda da tam 2/8/90 veya 1/9/90 korunabilir.
     - **50/50 Dengeli (Klasik)**: Her iki birlik havuzu da kalan kapasitenin yarısını karşılayabiliyorsa eşit (50/50) bölünür (Örn. 500k P / 250k S / 240k O $\rightarrow$ 80k P + 80k S = temiz 20/20/60 oluşumu).
   - Birlik türlerinden birinin stoğu hedefin altındaysa, o **kıt birlik türünün TAMAMI konuşlandırılır** (0 yedek kalır); kalan tüm açık diğer tür ile tamamlanır.

4. **10/10/80 ve 2/8/90 (1/9/90) Doğal Referanslardır**:
   - **10/10/80**, Dengeli modda okçular kapasitenin %80'ine ulaştığında kendiliğinden oluşur; **2/8/90** (veya **1/9/90**) ise S4 Süvari Öncelikli modda okçular kapasitenin %90'ına ulaştığında kendiliğinden oluşan doğal bir sonuçtur.
   - Uygulama okçu sayınız arttıkça kademeli olarak yürüyüşlerdeki okçu yoğunluğunu artırır.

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
