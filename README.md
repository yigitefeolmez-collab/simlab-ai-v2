# SimLab AI v2 — Yapay Zeka Tarihsel, Ekonomik & Trafik Simülasyon Platformu

**SimLab AI v2**, kullanıcıların doğal dilde yazdığı senaryoları (ör. *"Eğer Atatürk 1945 yılına kadar yaşasaydı neler olacağını söyle"*) tarihsel, ekonomik, demografik ve fiziksel kısıtlar çerçevesinde simüle eden; bilimsel gerçekçilik denetimi yapan, kamuya açık devlet/piyasa/banka/fon/şirket verilerini Google Haritalar tarzı harita ve canlı grafiklerle birleştiren sıfır derleme (zero-build) bir web platformudur.

## Öne Çıkan Özellikler

1. **AI Simülatör & Bilimsel Gerçekçilik Denetimi:**
   - Doğal dilde yazılan istemleri (`prompt`) tarihsel/ekonomik veya trafik parametrelerine dönüştürür.
   - Her simülasyon için **0–100 Bilimsel & Fiziksel Gerçekçilik Skoru** ve 3 sütunlu analiz üretir: *Fiziksel & Biyolojik Kısıtlar*, *Ekonomik & Mali Tutarlılık*, *Tarihsel & Sosyolojik Olasılık*.
   - İmkânsız varsayımları (ör. sınırsız para basarak %0 enflasyon, fizik yasalarını ihlal eden hedefler) yakalar ve bilimsel gerekçesiyle açıklar.
   - İsteğe bağlı olarak tarayıcıdan kendi Gemini API anahtarınızı bağlayarak canlı anlatım desteği alabilirsiniz (API anahtarı olmadan da yerel motorla %100 çalışır).
2. **Kamuya Açık Referans Veri Tabanı (`src/knowledge-base.js`):**
   - **Tarihsel & Makro Senaryolar:** Atatürk 1945 Karşı-Olgu (1938–1950), Türkiye 2026 Makro & TCMB, 2008 Küresel Finans Krizi, 1929 Büyük Buhranı, 2026–2035 AI Dönüşümü.
   - **Hükümetler & Merkez Bankaları:** Türkiye (TCMB), ABD (FED), Euro Bölgesi (ECB), Çin (PBOC), Japonya (BoJ), İngiltere (BoE).
   - **Borsalar, Fonlar, Bankalar & Şirketler:** BIST 100, S&P 500, NASDAQ 100, DAX 40, Altın, Brent; BlackRock, Vanguard, NBIM, TVF, Bridgewater; JPMorgan, HSBC, Deutsche Bank, Ziraat, İş Bankası, Garanti BBVA; Apple, Microsoft, NVIDIA, Saudi Aramco, THYAO, KCHOL, ASELS, TUPRS.
3. **Google Haritalar Tarzı Harita Sekmesi (`Harita`):**
   - Leaflet + CartoDB Voyager açık harita katmanı (çevrimdışı durumda otomatik Canvas vektör harita yedeği).
   - *Ekonomi & GSYH*, *Demografi & Beşeri*, *Siyasi & Jeopolitik Risk* ve *Piyasalar* katmanları ile tıklanabilir bölge bilgi kartları.
4. **Senkronize Grafikler & Filtrelenebilir Tablolar (`Grafikler & Tablolar`):**
   - Reel GSYH Büyümesi & Enflasyon, Nüfus & Beşeri Sermaye ve Piyasa/Kurum Etki Dağılımı grafikleri + anlık senaryo deltaları gösteren aranabilir kamu verisi tabloları.
5. **Trafik Modülü (`Trafik Modülü`):**
   - Orijinal `SimLab AI v2` `trafik` JSON şeması (`data/istanbul-aksam-default.json`) ile %100 geriye dönük uyumlu 2D koridor + Metrobüs/BRT fizik simülasyonu.

## Canlı Yayın

- **GitHub Pages:** https://yigitefeolmez-collab.github.io/simlab-ai-v2/

## Canlı (Anlık) Veri Akışları

Platform hiçbir zorunlu API anahtarı gerektirmeden aşağıdaki canlı veri kaynaklarıyla beslenir:

- **Döviz Kurları (Anlık):** `Frankfurter (ECB)` / `ExchangeRate-API` (`USD/TRY`, `EUR/TRY`, `EUR/USD`, `GBP`, `JPY`).
- **Hükümet & Makro Verileri (Canlı):** **World Bank Open Data API** üzerinden Türkiye, ABD, Almanya, Çin, Japonya ve İngiltere için en son resmi GSYH, enflasyon, işsizlik ve nüfus verileri.
- **Borsalar, Emtia, Bankalar & Şirketler (`data/live-market-data.json`):** `.github/workflows/update-live-data.yml` iş akışı her 6 saatte bir `scripts/fetch-live-markets.mjs` betiğini çalıştırarak BIST 100, S&P 500, NASDAQ 100, DAX, Nikkei, Altın, Brent, THYAO, KCHOL, ASELS, TUPRS, ISCTR, GARAN, AAPL, MSFT, NVDA, JPM, HSBC ve DB fiyatlarını otomatik günceller.
- **Trafik Hava & Yerel Saat (Canlı):** **Open-Meteo API** üzerinden seçili şehrin gerçek yerel saati ve anlık hava durumu çekilerek şerit verimi ve tepki süresine yansıtılabilir (isteğe bağlı TomTom Traffic Flow API desteği dahil).
- **Tarihsel Kaynak Özeti (Canlı):** **Türkçe Wikipedia REST API** üzerinden seçili tarihsel/kurumsal konunun anlık özeti ve kaynak bağlantısı gösterilir.
