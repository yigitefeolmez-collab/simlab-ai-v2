(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});

  const HISTORICAL_SCENARIOS = {
    "ataturk-1945": {
      id: "ataturk-1945",
      title: "Atatürk 1945'e Kadar Yaşasaydı (1938–1950)",
      era: "Tarihsel Karşı-Olgu",
      defaultPrompt: "Eğer Atatürk 1945 yılına kadar yaşasaydı neler olacağını söyle",
      summary:
        "1938 Türkiye temel verileri (17,0 milyon nüfus, %22 okuryazarlık, ~$1.620 kişi başı GSYH-PPP) üzerinden aktif tarafsızlık, Köy Enstitüleri, devletçi sanayileşme ve savaş sonrası kurumsal geçiş simülasyonu.",
      sourceNote: "TÜİK 1938 İstatistik Yıllığı, Maddison Project (2011 PPP), TBMM Bütçe Kayıtları",
      baseline: {
        populationM: 17.0,
        gdpPerCapitaUsd: 1620,
        inflation: 3.8,
        unemployment: 6.4,
        literacyPct: 22.4,
        debtToGdp: 24.5,
        baseGrowth: 4.8,
        marketBase: 100
      },
      defaultParams: {
        startYear: 1938,
        horizonYears: 12,
        kurumsalIstikrar: 84,
        egitimReformu: 82,
        savunmaHarcamasi: 6.5,
        disTicaretAcikligi: 38,
        politikaFaizi: 6,
        kamuYatirimi: 9.5,
        vergiYuku: 21,
        kureselRisk: 78,
        nufusArtisHizi: 1.9
      }
    },
    "turkiye-2026-makro": {
      id: "turkiye-2026-makro",
      title: "Türkiye 2026 Makroekonomi & Para Politikası",
      era: "Güncel Makroekonomi",
      defaultPrompt: "2026 yılında TCMB faizi %25'e düşerse BIST 100, enflasyon ve bankalar ne olur?",
      summary:
        "TCMB politika faizi, TÜİK enflasyon sepeti, cari denge, BIST 100 ve bankacılık/şirket bilançoları ışığında para politikası aktarım mekanizması simülasyonu.",
      sourceNote: "TCMB EVDS, TÜİK, Hazine ve Maliye Bakanlığı, IMF WEO, BIST Kamuya Açık Veriler",
      baseline: {
        populationM: 86.2,
        gdpPerCapitaUsd: 14600,
        inflation: 34.0,
        unemployment: 8.8,
        literacyPct: 97.6,
        debtToGdp: 29.5,
        baseGrowth: 3.4,
        marketBase: 10200
      },
      defaultParams: {
        startYear: 2026,
        horizonYears: 8,
        kurumsalIstikrar: 62,
        egitimReformu: 58,
        savunmaHarcamasi: 2.3,
        disTicaretAcikligi: 64,
        politikaFaizi: 38,
        kamuYatirimi: 4.2,
        vergiYuku: 25,
        kureselRisk: 46,
        nufusArtisHizi: 0.5
      }
    },
    "kuresel-2008-kriz": {
      id: "kuresel-2008-kriz",
      title: "2008 Küresel Finans Krizi — Alternatif Kurtarma",
      era: "Finans Tarihi",
      defaultPrompt: "2008 krizinde FED ve merkez bankaları faizi erken indirip bankaları kurtarsaydı ne olurdu?",
      summary:
        "Lehman Brothers şoku, FED/ECB likidite genişlemesi, küresel kredi daralması ve gelişmekte olan piyasalar üzerindeki yayılım simülasyonu.",
      sourceNote: "FRED (St. Louis Fed), BIS, SEC 10-K Kamuya Açık Banka Raporları, IMF GFSR",
      baseline: {
        populationM: 304.1,
        gdpPerCapitaUsd: 48400,
        inflation: 3.8,
        unemployment: 5.8,
        literacyPct: 99.0,
        debtToGdp: 68.0,
        baseGrowth: 2.1,
        marketBase: 1420
      },
      defaultParams: {
        startYear: 2008,
        horizonYears: 10,
        kurumsalIstikrar: 68,
        egitimReformu: 72,
        savunmaHarcamasi: 4.3,
        disTicaretAcikligi: 74,
        politikaFaizi: 2,
        kamuYatirimi: 6.8,
        vergiYuku: 26,
        kureselRisk: 86,
        nufusArtisHizi: 0.9
      }
    },
    "buhran-1929": {
      id: "buhran-1929",
      title: "1929 Büyük Buhranı — Altın Standardından Erken Çıkış",
      era: "Ekonomi Tarihi",
      defaultPrompt: "1929 Büyük Buhranında altın standardı 2 yıl erken terk edilseydi dünya ekonomisi nasıl etkilenirdi?",
      summary:
        "Deflasyon sarmalı, banka hücumları, gümrük tarifeleri ve erken parasal genişlemenin üretim ve istihdam üzerindeki etkisi.",
      sourceNote: "NBER Historical Statistics, Barry Eichengreen (Golden Fetters), Maddison Project",
      baseline: {
        populationM: 121.8,
        gdpPerCapitaUsd: 6900,
        inflation: -2.1,
        unemployment: 8.9,
        literacyPct: 95.7,
        debtToGdp: 16.5,
        baseGrowth: 1.5,
        marketBase: 310
      },
      defaultParams: {
        startYear: 1929,
        horizonYears: 10,
        kurumsalIstikrar: 54,
        egitimReformu: 64,
        savunmaHarcamasi: 1.8,
        disTicaretAcikligi: 32,
        politikaFaizi: 3,
        kamuYatirimi: 7.4,
        vergiYuku: 16,
        kureselRisk: 82,
        nufusArtisHizi: 0.8
      }
    },
    "kuresel-ai-2030": {
      id: "kuresel-ai-2030",
      title: "2026–2035 Küresel Yapay Zeka & Verimlilik Dönüşümü",
      era: "Gelecek Projeksiyonu",
      defaultPrompt: "2026-2035 arasında yapay zeka yatırımları ve eğitim reformu hızlanırsa büyüme ve istihdam ne olur?",
      summary:
        "Yüksek sermaye harcamaları (CapEx), toplam faktör verimliliği artışı, işgücü yeniden beceri kazanımı ve büyük teknoloji şirketleri etkisi.",
      sourceNote: "OECD Productivity Database, IMF AI Preparedness Index, Kamuya Açık 10-K Raporları",
      baseline: {
        populationM: 86.2,
        gdpPerCapitaUsd: 15200,
        inflation: 24.0,
        unemployment: 8.5,
        literacyPct: 98.0,
        debtToGdp: 30.2,
        baseGrowth: 3.9,
        marketBase: 10800
      },
      defaultParams: {
        startYear: 2026,
        horizonYears: 10,
        kurumsalIstikrar: 74,
        egitimReformu: 86,
        savunmaHarcamasi: 2.5,
        disTicaretAcikligi: 78,
        politikaFaizi: 22,
        kamuYatirimi: 6.4,
        vergiYuku: 24,
        kureselRisk: 42,
        nufusArtisHizi: 0.4
      }
    }
  };

  // Kamuya açık hükümet ve merkez bankası referans verileri
  const GOVERNMENTS = [
    {
      id: "tr",
      name: "Türkiye (TCMB / Hazine)",
      gdpRef: "$1,32 Trilyon",
      rateRef: "Yüksek sıkılaşma döngüsü (~%38–45)",
      inflationRef: "Dezenflasyon patikası (%30–42)",
      debtToGdp: 29.5,
      unemploymentRef: "%8,8",
      source: "TÜİK / TCMB / IMF WEO",
      rateSensitivity: -0.35,
      growthSensitivity: 1.0,
      riskSensitivity: -0.42
    },
    {
      id: "us",
      name: "ABD (FED / Hazine)",
      gdpRef: "$29,2 Trilyon",
      rateRef: "Nötr üstü politika (%4,0–4,5)",
      inflationRef: "%2,6 – %2,9",
      debtToGdp: 122.0,
      unemploymentRef: "%4,1",
      source: "FRED / BEA / BLS",
      rateSensitivity: -0.18,
      growthSensitivity: 0.72,
      riskSensitivity: -0.22
    },
    {
      id: "eu",
      name: "Euro Bölgesi / Almanya (ECB)",
      gdpRef: "$16,4 Trilyon",
      rateRef: "%2,5 – %3,25",
      inflationRef: "%2,1 – %2,5",
      debtToGdp: 88.2,
      unemploymentRef: "%6,3",
      source: "Eurostat / ECB",
      rateSensitivity: -0.2,
      growthSensitivity: 0.68,
      riskSensitivity: -0.3
    },
    {
      id: "cn",
      name: "Çin (PBOC)",
      gdpRef: "$18,7 Trilyon",
      rateRef: "Gevşek teşvik (%3,1 LPR)",
      inflationRef: "%0,4 – %1,1",
      debtToGdp: 86.4,
      unemploymentRef: "%5,1 (kentsel)",
      source: "NBS China / IMF",
      rateSensitivity: -0.12,
      growthSensitivity: 0.62,
      riskSensitivity: -0.34
    },
    {
      id: "jp",
      name: "Japonya (BoJ)",
      gdpRef: "$4,1 Trilyon",
      rateRef: "Kademeli normalleşme (%0,5–0,75)",
      inflationRef: "%2,3 – %2,8",
      debtToGdp: 251.0,
      unemploymentRef: "%2,5",
      source: "BoJ / Cabinet Office",
      rateSensitivity: -0.15,
      growthSensitivity: 0.48,
      riskSensitivity: -0.25
    },
    {
      id: "uk",
      name: "Birleşik Krallık (BoE)",
      gdpRef: "$3,6 Trilyon",
      rateRef: "%4,25 – %4,75",
      inflationRef: "%2,5 – %3,0",
      debtToGdp: 101.4,
      unemploymentRef: "%4,3",
      source: "ONS / Bank of England",
      rateSensitivity: -0.22,
      growthSensitivity: 0.58,
      riskSensitivity: -0.27
    }
  ];

  // Borsalar & Emtia
  const MARKETS = [
    {
      id: "bist100",
      name: "BIST 100",
      category: "Borsa Endeksi",
      region: "Türkiye",
      refValue: "~9.800 – 10.500 puan",
      source: "Borsa İstanbul Kamuya Açık Verileri",
      rateBeta: -0.58,
      growthBeta: 2.2,
      riskBeta: -0.45,
      opennessBeta: 0.35
    },
    {
      id: "sp500",
      name: "S&P 500",
      category: "Borsa Endeksi",
      region: "ABD",
      refValue: "~5.900 – 6.100 puan",
      source: "S&P Dow Jones Indices",
      rateBeta: -0.32,
      growthBeta: 1.55,
      riskBeta: -0.36,
      opennessBeta: 0.25
    },
    {
      id: "nasdaq100",
      name: "NASDAQ 100",
      category: "Teknoloji Endeksi",
      region: "ABD",
      refValue: "~20.800 – 21.600 puan",
      source: "Nasdaq Market Data",
      rateBeta: -0.46,
      growthBeta: 1.85,
      riskBeta: -0.42,
      opennessBeta: 0.38
    },
    {
      id: "dax",
      name: "DAX 40",
      category: "Borsa Endeksi",
      region: "Almanya / AB",
      refValue: "~19.800 – 21.000 puan",
      source: "Deutsche Börse",
      rateBeta: -0.28,
      growthBeta: 1.45,
      riskBeta: -0.38,
      opennessBeta: 0.42
    },
    {
      id: "nikkei225",
      name: "Nikkei 225",
      category: "Borsa Endeksi",
      region: "Japonya",
      refValue: "~38.500 – 40.000 puan",
      source: "JPX / Nikkei",
      rateBeta: -0.24,
      growthBeta: 1.2,
      riskBeta: -0.31,
      opennessBeta: 0.32
    },
    {
      id: "gold",
      name: "Altın (XAU/USD)",
      category: "Güvenli Liman Emtia",
      region: "Küresel",
      refValue: "~$2.600 – $2.850 / ons",
      source: "LBMA / World Gold Council",
      rateBeta: -0.18,
      growthBeta: -0.2,
      riskBeta: 0.44,
      opennessBeta: -0.08
    },
    {
      id: "brent",
      name: "Brent Petrol",
      category: "Enerji Emtia",
      region: "Küresel",
      refValue: "~$70 – $78 / varil",
      source: "ICE / IEA",
      rateBeta: -0.1,
      growthBeta: 1.15,
      riskBeta: 0.32,
      opennessBeta: 0.14
    },
    {
      id: "usdtry",
      name: "USD/TRY Baskısı (Kur Değişimi)",
      category: "Döviz Kuru",
      region: "Türkiye",
      refValue: "Reel faiz & enflasyon farkına duyarlı",
      source: "TCMB Gösterge Kurları",
      rateBeta: -0.42,
      growthBeta: -0.35,
      riskBeta: 0.38,
      opennessBeta: -0.18
    }
  ];

  // Küresel ve Yerel Fonlar
  const FUNDS = [
    {
      id: "blackrock",
      name: "BlackRock (iShares)",
      aumRef: "~$11,5 Trilyon AUM",
      focus: "Küresel ETF, Hisse & Sabit Getiri",
      source: "BlackRock Form 10-K",
      rateBeta: -0.26,
      growthBeta: 1.35,
      riskBeta: -0.28,
      opennessBeta: 0.28
    },
    {
      id: "vanguard",
      name: "Vanguard Group",
      aumRef: "~$9,8 Trilyon AUM",
      focus: "Uzun Vadeli Endeks & Tahvil Fonları",
      source: "Vanguard Public Disclosures",
      rateBeta: -0.22,
      growthBeta: 1.25,
      riskBeta: -0.22,
      opennessBeta: 0.22
    },
    {
      id: "nbim",
      name: "Norveç Devlet Varlık Fonu (NBIM)",
      aumRef: "~$1,75 Trilyon AUM",
      focus: "Küresel Hisse (%71), Tahvil & Altyapı",
      source: "Norges Bank Investment Management",
      rateBeta: -0.2,
      growthBeta: 1.2,
      riskBeta: -0.26,
      opennessBeta: 0.3
    },
    {
      id: "tvf",
      name: "Türkiye Varlık Fonu (TVF)",
      aumRef: "~$310+ Milyar Aktif Büyüklük",
      focus: "Stratejik Kamu İştirakleri, Enerji & Finans",
      source: "TVF Yıllık Faaliyet Raporu",
      rateBeta: -0.32,
      growthBeta: 1.65,
      riskBeta: -0.34,
      opennessBeta: 0.24
    },
    {
      id: "bridgewater",
      name: "Bridgewater Associates (All Weather)",
      aumRef: "~$110 Milyar AUM",
      focus: "Risk Paritesi, Altın & Makro Korunma",
      source: "SEC Form ADV",
      rateBeta: -0.08,
      growthBeta: 0.45,
      riskBeta: 0.16,
      opennessBeta: 0.12
    }
  ];

  // Bankalar
  const BANKS = [
    {
      id: "jpm",
      name: "JPMorgan Chase",
      region: "ABD",
      refMetric: "~$4,1 Trilyon Aktif • CET1 ~%15,3",
      source: "SEC Form 10-K",
      rateBeta: 0.14,
      growthBeta: 1.15,
      riskBeta: -0.26,
      opennessBeta: 0.18
    },
    {
      id: "hsbc",
      name: "HSBC Holdings",
      region: "İngiltere / Asya",
      refMetric: "~$3,0 Trilyon Aktif • Ticaret Finansmanı",
      source: "HSBC Annual Report",
      rateBeta: 0.1,
      growthBeta: 1.05,
      riskBeta: -0.28,
      opennessBeta: 0.36
    },
    {
      id: "db",
      name: "Deutsche Bank",
      region: "Almanya / AB",
      refMetric: "~€1,35 Trilyon Aktif • Kurumsal Bankacılık",
      source: "Deutsche Bank Annual Report",
      rateBeta: 0.08,
      growthBeta: 1.1,
      riskBeta: -0.34,
      opennessBeta: 0.26
    },
    {
      id: "ziraat",
      name: "T.C. Ziraat Bankası",
      region: "Türkiye",
      refMetric: "Türkiye'nin en büyük aktif ölçeği • Tarım/KOBİ",
      source: "BDDK & Ziraat KAP Bildirimleri",
      rateBeta: -0.28,
      growthBeta: 1.4,
      riskBeta: -0.32,
      opennessBeta: 0.16
    },
    {
      id: "isbank",
      name: "Türkiye İş Bankası (ISCTR)",
      region: "Türkiye",
      refMetric: "Özel sektör lideri • Güçlü iştirak portföyü",
      source: "KAP / İş Bankası Finansal Raporları",
      rateBeta: -0.34,
      growthBeta: 1.55,
      riskBeta: -0.36,
      opennessBeta: 0.24
    },
    {
      id: "garanti",
      name: "Garanti BBVA (GARAN)",
      region: "Türkiye",
      refMetric: "Yüksek özkaynak kârlılığı & dijital bankacılık",
      source: "KAP / BBVA Raporları",
      rateBeta: -0.31,
      growthBeta: 1.5,
      riskBeta: -0.34,
      opennessBeta: 0.22
    }
  ];

  // Şirketler
  const COMPANIES = [
    {
      id: "apple",
      name: "Apple Inc. (AAPL)",
      sector: "Tüketici Teknolojisi",
      refMetric: "~$391 Milyar Yıllık Gelir",
      source: "SEC Form 10-K",
      rateBeta: -0.24,
      growthBeta: 1.25,
      riskBeta: -0.28,
      opennessBeta: 0.34,
      defenseBeta: -0.05
    },
    {
      id: "msft",
      name: "Microsoft Corp. (MSFT)",
      sector: "Bulut & Kurumsal Yazılım",
      refMetric: "~$245 Milyar Yıllık Gelir",
      source: "SEC Form 10-K",
      rateBeta: -0.22,
      growthBeta: 1.35,
      riskBeta: -0.22,
      opennessBeta: 0.28,
      defenseBeta: 0.04
    },
    {
      id: "nvda",
      name: "NVIDIA Corp. (NVDA)",
      sector: "Yarı İletken & Yapay Zeka",
      refMetric: "~$130+ Milyar Gelir Ölçeği",
      source: "SEC Form 10-K",
      rateBeta: -0.38,
      growthBeta: 1.85,
      riskBeta: -0.36,
      opennessBeta: 0.42,
      defenseBeta: 0.08
    },
    {
      id: "aramco",
      name: "Saudi Aramco",
      sector: "Enerji & Petrokimya",
      refMetric: "~$480+ Milyar Gelir • Günlük ~9M+ varil",
      source: "Tadawul Kamuya Açık Raporlar",
      rateBeta: -0.08,
      growthBeta: 0.95,
      riskBeta: 0.22,
      opennessBeta: 0.16,
      defenseBeta: 0.12
    },
    {
      id: "thy",
      name: "Türk Hava Yolları (THYAO)",
      sector: "Havacılık & Küresel Lojistik",
      refMetric: "Dünyada en çok ülkeye uçan ağ • 450+ uçak",
      source: "KAP / THY Yatırımcı İlişkileri",
      rateBeta: -0.24,
      growthBeta: 1.65,
      riskBeta: -0.48,
      opennessBeta: 0.46,
      defenseBeta: -0.15
    },
    {
      id: "kchol",
      name: "Koç Holding (KCHOL)",
      sector: "Sanayi, Otomotiv, Enerji & Finans",
      refMetric: "Türkiye ihracatının ~%7+ payı",
      source: "KAP / Koç Holding Faaliyet Raporu",
      rateBeta: -0.32,
      growthBeta: 1.6,
      riskBeta: -0.34,
      opennessBeta: 0.36,
      defenseBeta: -0.04
    },
    {
      id: "asels",
      name: "ASELSAN (ASELS)",
      sector: "Savunma Elektroniği & İleri Teknoloji",
      refMetric: "~$12+ Milyar Bakiye Sipariş (Backlog)",
      source: "KAP / ASELSAN Faaliyet Raporu",
      rateBeta: -0.14,
      growthBeta: 1.05,
      riskBeta: 0.12,
      opennessBeta: 0.14,
      defenseBeta: 0.58
    },
    {
      id: "tuprs",
      name: "Tüpraş (TUPRS)",
      sector: "Rafineri & Enerji Dönüşümü",
      refMetric: "30 milyon ton/yıl ham petrol işleme kapasitesi",
      source: "KAP / Tüpraş Yatırımcı Sunumu",
      rateBeta: -0.2,
      growthBeta: 1.2,
      riskBeta: 0.08,
      opennessBeta: 0.2,
      defenseBeta: 0.04
    }
  ];

  // Harita Bölgeleri: Tarihsel/Stratejik (1923-1955) ve Modern Küresel Finans/Ekonomi Merkezleri
  const MAP_REGIONS = {
    historical: [
      {
        id: "ankara-hist",
        name: "Ankara (Cumhuriyet Yönetim Merkezi)",
        lat: 39.9334,
        lng: 32.8597,
        role: "Siyasi Karar Merkezi, Devletçilik & Diplomasi",
        institutions: "TBMM, Türkiye Cumhuriyet Merkez Bankası (1931), Sümerbank",
        popWeight: 0.14,
        growthMult: 1.15,
        riskMult: 0.72
      },
      {
        id: "istanbul-hist",
        name: "İstanbul (Ticaret, Boğazlar & Finans)",
        lat: 41.0082,
        lng: 28.9784,
        pinAlign: "left",
        role: "Boğazlar Güvenliği (Montrö), Ticaret & Erken Bankacılık",
        institutions: "Türkiye İş Bankası, İstanbul Borsası, Liman Ticareti",
        popWeight: 0.22,
        growthMult: 1.12,
        riskMult: 1.1
      },
      {
        id: "karabuk-hist",
        name: "Karabük – Zonguldak Sanayi Havzası",
        lat: 41.2061,
        lng: 32.6204,
        role: "Ağır Sanayi, Kömür & Demir-Çelik Üssü (1937–1945)",
        institutions: "Karabük Demir Çelik (1937), Etibank Kömür İşletmeleri",
        popWeight: 0.08,
        growthMult: 1.32,
        riskMult: 0.65
      },
      {
        id: "izmir-hist",
        name: "İzmir & Ege Tarım-İhracat Koridoru",
        lat: 38.4237,
        lng: 27.1428,
        role: "Tarımsal İhracat, Fuar & Batı Ticaret Kapısı",
        institutions: "İzmir İktisat Kongresi Mirası, İhracat Kooperatifleri",
        popWeight: 0.13,
        growthMult: 1.08,
        riskMult: 0.85
      },
      {
        id: "hasanoglan-hist",
        name: "Anadolu Köy Enstitüleri Ağı (Kayseri / Sivas)",
        lat: 38.7312,
        lng: 35.4787,
        role: "Köy Enstitüleri, Okuryazarlık & Kırsal Kalkınma",
        institutions: "21 Köy Enstitüsü Ağı, Hasanoğlan Yüksek Köy Enstitüsü",
        popWeight: 0.43,
        growthMult: 1.24,
        riskMult: 0.55
      },
      {
        id: "berlin-hist",
        name: "Berlin (Avrupa Savaş & Ticaret Baskısı)",
        lat: 52.52,
        lng: 13.405,
        role: "1939–1945 Krom Ticareti & Savaş Tehdidi Ekseni",
        institutions: "II. Dünya Savaşı Avrupa Cephesi",
        popWeight: 0,
        growthMult: 0.6,
        riskMult: 1.35
      },
      {
        id: "london-hist",
        name: "Londra (Müttefik Finans & Diplomasi)",
        lat: 51.5074,
        lng: -0.1278,
        role: "1939 Türk-İngiliz-Fransız İttifakı & Kredi Hattı",
        institutions: "Bank of England, Londra Altın & Ticaret Piyasası",
        popWeight: 0,
        growthMult: 0.9,
        riskMult: 1.05
      },
      {
        id: "moscow-hist",
        name: "Moskova (Kuzey Sınırı & Boğazlar Dinamiği)",
        lat: 55.7558,
        lng: 37.6173,
        role: "1945 Sonrası Sovyet Talepleri & Denge Politikası",
        institutions: "Sovyet Sanayi Kredisi (1932–38) ve 1945 Diplomatik Gerilimi",
        popWeight: 0,
        growthMult: 0.72,
        riskMult: 1.28
      }
    ],
    modern: [
      {
        id: "istanbul-mod",
        name: "İstanbul (BIST & Finans Merkezi)",
        lat: 41.0082,
        lng: 28.9784,
        pinAlign: "left",
        role: "Borsa İstanbul, Ticari Bankalar & Küresel Ulaşım Hub'ı",
        institutions: "BIST 100, İş Bankası, Garanti BBVA, THY, Koç Holding, TVF",
        popWeight: 0.19,
        growthMult: 1.18,
        riskMult: 0.95
      },
      {
        id: "ankara-mod",
        name: "Ankara (TCMB, Hazine & Savunma Teknolojisi)",
        lat: 39.9334,
        lng: 32.8597,
        role: "Para & Maliye Politikası, Savunma Sanayii Merkezi",
        institutions: "TCMB, Hazine ve Maliye, Ziraat Bankası, ASELSAN",
        popWeight: 0.08,
        growthMult: 1.06,
        riskMult: 0.78
      },
      {
        id: "izmir-mod",
        name: "İzmir – Kocaeli Sanayi & Enerji Kuşağı",
        lat: 38.4237,
        lng: 27.1428,
        role: "İhracat Limanları, Rafineri & Yenilenebilir Enerji",
        institutions: "Tüpraş, Ege Serbest Bölgesi, Liman Lojistiği",
        popWeight: 0.11,
        growthMult: 1.14,
        riskMult: 0.82
      },
      {
        id: "ny-mod",
        name: "New York (FED, S&P 500 & Küresel Fonlar)",
        lat: 40.7128,
        lng: -74.006,
        role: "Küresel Dolar Likiditesi & Sermaye Piyasaları",
        institutions: "FED, S&P 500, NASDAQ 100, BlackRock, JPMorgan, Apple/MSFT/NVDA",
        popWeight: 0,
        growthMult: 1.05,
        riskMult: 0.88
      },
      {
        id: "london-mod",
        name: "Londra (BoE, Emtia & Eurobond Piyasası)",
        lat: 51.5074,
        lng: -0.1278,
        role: "Uluslararası Sendikasyon Kredileri, Altın & Brent Fiyatlaması",
        institutions: "Bank of England, HSBC, LBMA Altın, ICE Brent",
        popWeight: 0,
        growthMult: 0.96,
        riskMult: 0.86
      },
      {
        id: "frankfurt-mod",
        name: "Frankfurt (ECB & Avrupa Sanayi Finansmanı)",
        lat: 50.1109,
        lng: 8.6821,
        role: "Euro Bölgesi Para Politikası & Gümrük Birliği Ticareti",
        institutions: "ECB, DAX 40, Deutsche Bank",
        popWeight: 0,
        growthMult: 0.98,
        riskMult: 0.84
      },
      {
        id: "tokyo-mod",
        name: "Tokyo (BoJ & Asya-Pasifik Teknoloji)",
        lat: 35.6762,
        lng: 139.6503,
        role: "Carry-Trade Likiditesi & Yarı İletken Tedarik Zinciri",
        institutions: "Bank of Japan, Nikkei 225",
        popWeight: 0,
        growthMult: 0.92,
        riskMult: 0.8
      },
      {
        id: "riyadh-mod",
        name: "Riyad (Enerji Arzı & Körfez Sermayesi)",
        lat: 24.7136,
        lng: 46.6753,
        role: "Küresel Enerji Fiyatları & Doğrudan Yatırım Fonları",
        institutions: "Saudi Aramco, Körfez Varlık Fonları",
        popWeight: 0,
        growthMult: 0.95,
        riskMult: 0.92
      }
    ]
  };

  SimLab.KnowledgeBase = {
    HISTORICAL_SCENARIOS,
    GOVERNMENTS,
    MARKETS,
    FUNDS,
    BANKS,
    COMPANIES,
    MAP_REGIONS
  };
})(typeof window !== "undefined" ? window : globalThis);
