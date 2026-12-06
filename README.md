# SimLab AI v2 — Trafik ve Toplu Taşıma Simülasyon Platformu

**SimLab AI v2**, kentsel trafik akışını, sürücü tepki sürelerini, otonom araç oranını, şerit verimliliğini ve toplu taşıma parametrelerini gerçek zamanlı 2D fizik motoru ile modelleyen, sıfır derleme (zero-build) gereksinimli etkileşimli bir web uygulamasıdır.

## Özellikler

- **Gerçek Zamanlı 2D Trafik & Metrobüs Simülasyonu:** 3 genel trafik şeridi ve 1 ayrılmış toplu taşıma (Metrobüs/BRT) şeridinden oluşan 1000 m'lik döngüsel koridor üzerinde IDM tabanlı araç takip fiziği, şerit değiştirme, fren şok dalgaları ve darboğaz modellemesi.
- **Tam JSON İçe / Dışa Aktarma Uyumluluğu:** `SimLab AI v2` dışa aktarma şeması ile birebir uyumlu senaryo yükleme, dosya içe aktarma, tek tıkla kopyalama ve indirme.
- **Şehir & Zaman Dilimi Profilleri:** İstanbul, Ankara, İzmir, Bursa ve Antalya şehir profilleri ile Sabah, Öğle, Akşam ve Gece yoğunluk/aydınlatma modları.
- **Canlı Telemetri & AI Analiz Motoru:** Ortalama hız, tıkanıklık oranı, koridor akışı, toplu taşıma payı, 10 km seyahat süresi, CO₂ emisyonu ve güvenlik skoru KPI kartları; canlı zaman serisi grafiği ve dinamik Türkçe öneriler.
- **Baz Senaryo Karşılaştırması:** Mevcut durumu "Baz Kaydet" ile sabitleyip parametre değişikliklerinin KPI'lara etkisini anlık delta rozetleriyle izleme.

## JSON Şeması

Varsayılan başlangıç senaryosu (`data/istanbul-aksam-default.json`):

```json
{
  "platform": "SimLab AI v2",
  "exportedAt": "2026-12-05T21:26:52.396Z",
  "activeModule": "trafik",
  "parameters": {
    "aracSayisi": 46,
    "tepkiSuresi": 680,
    "otonomOran": 15,
    "hizLimiti": 80,
    "city": "istanbul",
    "timeSlot": "aksam",
    "headway": 6,
    "fare": 22,
    "laneEff": 72
  }
}
```

| Parametre | Açıklama | Aralık |
|---|---|---|
| `aracSayisi` | Koridordaki özel araç sayısı | `10 – 120` |
| `tepkiSuresi` | İnsan sürücü ortalama tepki süresi (ms) | `200 – 1500` |
| `otonomOran` | Otonom araç yüzdesi (%) | `0 – 100` |
| `hizLimiti` | Koridor hız limiti (km/s) | `30 – 130` |
| `city` | Şehir profili (`istanbul`, `ankara`, `izmir`, `bursa`, `antalya`) | — |
| `timeSlot` | Zaman dilimi (`sabah`, `ogle`, `aksam`, `gece`) | — |
| `headway` | Toplu taşıma sefer aralığı (dk) | `2 – 20` |
| `fare` | Tek biniş ücreti (TL) | `5 – 60` |
| `laneEff` | Şerit verimliliği (%) | `40 – 100` |

## Yerelde Çalıştırma

Herhangi bir build aracı veya `npm install` gerekmez:

1. `index.html` dosyasını doğrudan tarayıcıda açabilirsiniz, **veya**
2. Yerel bir HTTP sunucusuyla çalıştırmak için proje klasöründe şu komutlardan birini çalıştırın:

```powershell
py -m http.server 8080
```

Ardından tarayıcıdan `http://localhost:8080` adresine gidin.

## GitHub'a Yükleme ve GitHub Pages ile Yayınlama

### Yöntem 1: GitHub Web Arayüzü ile (Git kurulu değilse)

1. GitHub'da yeni bir repository oluşturun (ör. `simlab-ai-v2`).
2. Depo sayfasında **Add file -> Upload files** seçeneğine tıklayın.
3. Bu klasördeki tüm dosya ve alt klasörleri (`index.html`, `styles.css`, `src/`, `data/`, `.github/`, `.nojekyll`, `README.md`) sürükleyip bırakın ve **Commit changes** deyin.
4. Depoda **Settings -> Pages** bölümüne gidin.
5. **Source** olarak **GitHub Actions** (veya **Deploy from a branch -> main / root**) seçin. Birkaç saniye içinde siteniz `https://<kullanici-adin>.github.io/simlab-ai-v2/` adresinde yayına girecektir.

### Yöntem 2: Git CLI ile

```bash
git init
git add .
git commit -m "feat: SimLab AI v2 trafik simulasyon web sitesi"
git branch -M main
git remote add origin https://github.com/<kullanici-adin>/simlab-ai-v2.git
git push -u origin main
```

`.github/workflows/deploy-pages.yml` iş akışı `main` dalına her `push` işleminde siteyi otomatik olarak GitHub Pages'e yayınlar (Settings -> Pages altında Source: **GitHub Actions** seçili olmalıdır).
