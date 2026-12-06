(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});
  const STORAGE_KEY = "simlab_gemini_api_key";

  function normalizeText(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/ı/g, "i")
      .replace(/İ/g, "i")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c");
  }

  function extractNumberNear(norm, regexList) {
    for (const rx of regexList) {
      const m = norm.match(rx);
      if (m && m[1] !== undefined) {
        const val = Number(String(m[1]).replace(",", "."));
        if (Number.isFinite(val)) return val;
      }
    }
    return null;
  }

  function hasAny(norm, words) {
    return words.some((w) => norm.includes(w));
  }

  function analyzeTrafficPrompt(promptText, norm, currentTrafficParams) {
    const patch = { ...(currentTrafficParams || SimLab.Presets.DEFAULT_JSON.parameters) };
    const appliedNotes = [];

    const autoVal = extractNumberNear(norm, [
      /%\s*(\d+(?:\.\d+)?)\s*otonom/,
      /otonom\s*(?:oran[iu]?)?\s*%?\s*(\d+(?:\.\d+)?)/
    ]);
    if (autoVal !== null) {
      patch.otonomOran = Math.min(100, Math.max(0, Math.round(autoVal)));
      appliedNotes.push(`Otonom Oran: %${patch.otonomOran}`);
    }

    const carVal = extractNumberNear(norm, [
      /(\d+)\s*arac/,
      /arac\s*sayisi\s*(\d+)/
    ]);
    if (carVal !== null) {
      patch.aracSayisi = Math.min(120, Math.max(10, Math.round(carVal)));
      appliedNotes.push(`Araç Sayısı: ${patch.aracSayisi}`);
    }

    const speedVal = extractNumberNear(norm, [
      /(\d+)\s*km\/?s/,
      /hiz\s*(?:limiti)?\s*(\d+)/
    ]);
    if (speedVal !== null) {
      patch.hizLimiti = Math.min(130, Math.max(30, Math.round(speedVal)));
      appliedNotes.push(`Hız Limiti: ${patch.hizLimiti} km/s`);
    }

    const hwVal = extractNumberNear(norm, [
      /(\d+)\s*(?:dk|dakika)\s*(?:metrobus|sefer|aralik)/,
      /(?:metrobus|sefer\s*araligi)\s*(\d+)\s*(?:dk|dakika)?/
    ]);
    if (hwVal !== null) {
      patch.headway = Math.min(20, Math.max(2, Math.round(hwVal)));
      appliedNotes.push(`Metrobüs Sefer Aralığı: ${patch.headway} dk`);
    }

    const laneVal = extractNumberNear(norm, [
      /%\s*(\d+)\s*serit/,
      /serit\s*verim(?:liligi)?\s*%?\s*(\d+)/
    ]);
    if (laneVal !== null) {
      patch.laneEff = Math.min(100, Math.max(40, Math.round(laneVal)));
      appliedNotes.push(`Şerit Verimliliği: %${patch.laneEff}`);
    }

    const reactVal = extractNumberNear(norm, [/(\d+)\s*ms/]);
    if (reactVal !== null) {
      patch.tepkiSuresi = Math.min(1500, Math.max(200, Math.round(reactVal)));
      appliedNotes.push(`Tepki Süresi: ${patch.tepkiSuresi} ms`);
    }

    if (norm.includes("ankara")) patch.city = "ankara";
    else if (norm.includes("izmir")) patch.city = "izmir";
    else if (norm.includes("bursa")) patch.city = "bursa";
    else if (norm.includes("antalya")) patch.city = "antalya";
    else if (norm.includes("istanbul")) patch.city = "istanbul";

    if (norm.includes("sabah")) patch.timeSlot = "sabah";
    else if (norm.includes("ogle")) patch.timeSlot = "ogle";
    else if (norm.includes("gece")) patch.timeSlot = "gece";
    else if (norm.includes("aksam")) patch.timeSlot = "aksam";

    // Physics plausibility check for traffic
    const vMs = patch.hizLimiti / 3.6;
    const reactDist = vMs * (patch.tepkiSuresi / 1000);
    const brakeDist = (vMs * vMs) / (2 * 6.5);
    const totalStopDist = reactDist + brakeDist;

    let score = 88;
    let verdict = "Fiziksel Olarak Gerçekçi";
    let tone = "good";
    let physicsNote = `${patch.hizLimiti} km/s hız limitinde insan sürücü (${patch.tepkiSuresi} ms) için durma mesafesi ~${totalStopDist.toFixed(1)} m hesaplanır. Bu değer IDM takip fiziği ve yol sürtünme katsayısı ile uyumludur.`;

    if (patch.aracSayisi >= 100 && patch.hizLimiti >= 110 && patch.otonomOran < 25) {
      score = 48;
      verdict = "Düşük Olasılık — Şok Dalgası Doygunluğu";
      tone = "warn";
      physicsNote = `${patch.aracSayisi} araç/km yoğunluğunda insan tepkisiyle (${patch.tepkiSuresi} ms) ${patch.hizLimiti} km/s akış hızının korunması kinematik dalga teorisine göre mümkün değildir; trafik kendiliğinden dur-kalk fazına çöker.`;
    }

    return {
      targetModule: "trafik",
      prompt: promptText,
      trafficPatch: patch,
      appliedNotes,
      summary: `Trafik & Toplu Taşıma parametreleri isteminize göre güncellendi (${patch.city.toUpperCase()} / ${patch.timeSlot}).`,
      plausibility: {
        score,
        badge: verdict,
        tone,
        pillars: [
          { title: "Kinematik & Fren Fiziği", body: physicsNote },
          {
            title: "Kapasite & Akış Dengesi",
            body: `%${patch.otonomOran} otonom oranı ve ${patch.headway} dk metrobüs sıklığı ile toplam koridor kapasitesi Trafik Modülü sekmesinde canlı olarak güncellendi.`
          }
        ]
      },
      highlights: [
        `Araç sayısı ${patch.aracSayisi}, hız limiti ${patch.hizLimiti} km/s, şerit verimi %${patch.laneEff}.`,
        `Detaylı 2D animasyonu ve fren dalgalarını görmek için "Trafik Modülü" sekmesine geçebilirsiniz.`
      ],
      suggestions: [
        "Otonom oranı %80 yapıp şok dalgalarının nasıl sönümlendiğini deneyin",
        "Şerit verimliliğini %92'ye çıkararak darboğaz kaybını ölçün"
      ]
    };
  }

  function analyzePrompt(promptText, state) {
    const KB = SimLab.KnowledgeBase;
    const Macro = SimLab.MacroSimulation;
    const text = String(promptText || "").trim();
    const norm = normalizeText(text);

    // Check if user specifically asks a traffic simulation prompt
    const isTraffic =
      hasAny(norm, ["trafik", "metrobus", "serit verim", "tepki suresi", "hiz limiti", "otonom arac", "arac sayisi"]) &&
      !hasAny(norm, ["ataturk", "1945", "enflasyon", "gsyh", "borsa", "bist", "tcmb", "fed", "banka", "ekonomi", "2008", "1929"]);

    if (isTraffic) {
      return analyzeTrafficPrompt(text, norm, state && state.trafficParams);
    }

    // Detect impossible / sci-fi / thermodynamic or accounting contradictions
    const extraFlags = {};
    let impossibleTopic = null;

    if (
      hasAny(norm, [
        "sinirsiz para bas",
        "para basarak",
        "sonsuz enerji",
        "isik hizi",
        "zamanda yolculuk",
        "yercekimi yok",
        "yercekimini kaldir",
        "olumsuz",
        "fizik kurallarini",
        "%0 enflasyonla %50",
        "%0 enflasyonla %60",
        "sifir enflasyon ve %50",
        "sifir enflasyonla %60"
      ])
    ) {
      impossibleTopic = true;
      if (hasAny(norm, ["sinirsiz para", "para bas", "enflasyon"])) {
        extraFlags.economicViolation =
          "Parasal miktar teorisi (M·V = P·Y) gereği üretim kapasitesi artmadan sınırsız para basmak reel refah üretmez; doğrudan hiperenflasyon ve para birimi çöküşüne yol açar. Hem %0 enflasyon hem sınırsız parasal genişleme aynı anda gerçekleşemez.";
      }
      if (hasAny(norm, ["isik hizi", "zamanda yolculuk", "yercekimi", "sonsuz enerji", "olumsuz"])) {
        extraFlags.physicalViolation =
          "İstediğiniz varsayım termodinamik yasaları (enerjinin korunumu, entropi) veya özel görelilik / biyolojik ömür sınırları ile çelişmektedir. Fiziksel olarak bu koşul gerçek dünyada oluşamaz; simülasyon en yakın gerçekçi sınır değerleriyle çalıştırıldı.";
      }
      if (!extraFlags.physicalViolation && !extraFlags.economicViolation) {
        extraFlags.economicViolation =
          "Belirtilen eşzamanlı hedefler (sıfır maliyetle aşırı büyüme) makroekonomik kaynak kısıtı ve bütçe özdeşliği ile çelişmektedir.";
      }
    }

    // Select base historical / macro scenario
    let scenarioId = (state && state.scenarioId) || "ataturk-1945";
    if (hasAny(norm, ["ataturk", "1945", "1938", "koy enstitu", "varlik vergisi", "inonu"])) {
      scenarioId = "ataturk-1945";
    } else if (hasAny(norm, ["2008", "lehman", "mortgage", "subprime"])) {
      scenarioId = "kuresel-2008-kriz";
    } else if (hasAny(norm, ["1929", "buhran", "altin standard"])) {
      scenarioId = "buhran-1929";
    } else if (hasAny(norm, ["yapay zeka", "2030", "2035", "otomasyon", "verimlilik"])) {
      scenarioId = "kuresel-ai-2030";
    } else if (
      hasAny(norm, ["2026", "tcmb", "bist", "enflasyon", "faiz", "banka", "fon", "thy", "aselsan", "koc", "dolar", "fed", "borsa"])
    ) {
      scenarioId = "turkiye-2026-makro";
    }

    const scenarioMeta = KB.HISTORICAL_SCENARIOS[scenarioId];
    const params = { ...scenarioMeta.defaultParams };
    const appliedNotes = [];

    // Apply qualitative scenario modifiers from prompt
    if (scenarioId === "ataturk-1945") {
      if (hasAny(norm, ["savasa gir", "savas katil", "cephe", "hitler", "mihver", "muttefiklerle savas"])) {
        params.savunmaHarcamasi = 13.5;
        params.kureselRisk = 92;
        params.kamuYatirimi = 5.5;
        params.nufusArtisHizi = 0.7;
        appliedNotes.push("II. Dünya Savaşı'na fiili katılım varsayıldı (Savunma %13,5, Risk 92/100).");
      } else {
        if (hasAny(norm, ["tarafsiz", "baris", "savas disi"])) {
          params.savunmaHarcamasi = 5.5;
          params.kureselRisk = 70;
          appliedNotes.push("Aktif tarafsızlık politikası korundu.");
        }
        if (hasAny(norm, ["koy enstitu", "egitim", "okuma", "universite", "bilim"])) {
          params.egitimReformu = 92;
          appliedNotes.push("Eğitim & Köy Enstitüleri reformu hızlandırıldı (92/100).");
        }
        if (hasAny(norm, ["serbest piyasa", "liberal", "dis ticaret", "ozel sektor"])) {
          params.disTicaretAcikligi = 62;
          params.kamuYatirimi = 7.0;
          appliedNotes.push("Dış ticaret açıklığı ve özel sektör payı artırıldı (62/100).");
        }
        if (hasAny(norm, ["sanayi", "devletci", "sumerbank", "demir celik", "kalkinma"])) {
          params.kamuYatirimi = 11.5;
          appliedNotes.push("Devletçi sanayi ve altyapı yatırımı güçlendirildi (%11,5 GSYH).");
        }
      }
      if (norm.includes("1945") && !norm.includes("1950")) {
        params.horizonYears = 12; // 1938 -> 1950 shows both 1945 war end & post-war effect
      }
    }

    // Numeric parameter extraction from prompt
    const rateVal = extractNumberNear(norm, [
      /faiz(?:i|ler|leri)?\s*%?\s*(\d+(?:\.\d+)?)/,
      /%\s*(\d+(?:\.\d+)?)\s*faiz/
    ]);
    if (rateVal !== null) {
      params.politikaFaizi = Math.min(60, Math.max(0, Math.round(rateVal)));
      appliedNotes.push(`Politika Faizi: %${params.politikaFaizi}`);
    }

    const taxVal = extractNumberNear(norm, [
      /vergi(?:yi|ler|leri)?\s*%?\s*(\d+(?:\.\d+)?)/,
      /%\s*(\d+(?:\.\d+)?)\s*vergi/
    ]);
    if (taxVal !== null) {
      params.vergiYuku = Math.min(50, Math.max(10, Math.round(taxVal)));
      appliedNotes.push(`Vergi Yükü: %${params.vergiYuku}`);
    }

    const defVal = extractNumberNear(norm, [
      /savunma\s*(?:harcamasi|butcesi)?\s*%?\s*(\d+(?:\.\d+)?)/
    ]);
    if (defVal !== null) {
      params.savunmaHarcamasi = Math.min(18, Math.max(1, Number(defVal.toFixed(1))));
      appliedNotes.push(`Savunma Harcaması: %${params.savunmaHarcamasi} GSYH`);
    }

    const eduVal = extractNumberNear(norm, [
      /egitim\s*(?:reformu)?\s*%?\s*(\d+)/
    ]);
    if (eduVal !== null) {
      params.egitimReformu = Math.min(100, Math.max(0, Math.round(eduVal)));
      appliedNotes.push(`Eğitim Reformu: ${params.egitimReformu}/100`);
    }

    if (hasAny(norm, ["kriz", "resesyon", "cokus", "ambargo", "savas"]) && scenarioId !== "ataturk-1945") {
      params.kureselRisk = Math.min(100, Math.max(params.kureselRisk, 80));
      appliedNotes.push(`Küresel Risk yükseltildi (${params.kureselRisk}/100).`);
    }
    if (hasAny(norm, ["faiz indir", "gevseme", "ucuz kredi"]) && rateVal === null) {
      params.politikaFaizi = Math.max(4, Math.round(params.politikaFaizi * 0.65));
      appliedNotes.push(`Parasal gevşeme uygulandı (Faiz: %${params.politikaFaizi}).`);
    }
    if (hasAny(norm, ["faiz art", "sikilasma"]) && rateVal === null) {
      params.politikaFaizi = Math.min(55, Math.round(params.politikaFaizi * 1.28));
      appliedNotes.push(`Parasal sıkılaşma uygulandı (Faiz: %${params.politikaFaizi}).`);
    }

    const growthClaim = extractNumberNear(norm, [/%\s*(\d+(?:\.\d+)?)\s*buyu/]);
    if (growthClaim !== null && growthClaim > 15) {
      extraFlags.economicViolation =
        `Yıllık %${growthClaim} sürdürülebilir GSYH büyümesi fiziksel sermaye birikimi, enerji arzı ve işgücü verimliliği sınırlarıyla bağdaşmaz. Gerçekçi büyüme tavanı ~%6–9 aralığındadır.`;
    }

    const simResult = Macro.runSimulation(scenarioId, params, extraFlags);
    const kpi = simResult.summaryKPIs;
    const startY = params.startYear;
    const endY = startY + params.horizonYears;

    const topMarket = [...simResult.marketImpacts].sort((a, b) => Math.abs(b.simDeltaPct) - Math.abs(a.simDeltaPct))[0];
    const topCompany = [...simResult.companyImpacts].sort((a, b) => Math.abs(b.simDeltaPct) - Math.abs(a.simDeltaPct))[0];

    let narrative = "";
    if (scenarioId === "ataturk-1945") {
      const y1945 = simResult.years.find((y) => y.year === 1945) || simResult.years[simResult.years.length - 1];
      narrative =
        `1938 temelinden (17,0 milyon nüfus, ~$1.620 kişi başı GSYH-PPP, %22,4 okuryazarlık) başlayan bu karşı-olgu simülasyonunda; ` +
        `1945 yılına gelindiğinde nüfusun ${y1945.populationM.toFixed(2)} milyona, okuryazarlık oranının %${y1945.literacyPct.toFixed(1)}'e ve ` +
        `kişi başı gelirin ~$${y1945.gdpPerCapita.toLocaleString("tr-TR")} (PPP) düzeyine ulaşması öngörülür. ` +
        `Kurumsal istikrar (${params.kurumsalIstikrar}/100) ve eğitim hamlesi (${params.egitimReformu}/100), ` +
        `II. Dünya Savaşı kaynaklı küresel risklere (${params.kureselRisk}/100) rağmen savaş sonrası çok partili demokrasiye geçişi daha güçlü beşeri sermayeyle destekler.`;
    } else if (impossibleTopic) {
      narrative =
        `İstediğiniz senaryo fiziksel veya makroekonomik korunum yasalarıyla çeliştiği için bilimsel olarak gerçekleşemez. ` +
        `Bunun yerine sistem, mevcut kamu verileriyle uyumlu en yakın gerçekçi sınır parametrelerini (${startY}–${endY}) çalıştırdı: ` +
        `ortalama büyüme %${kpi.avgGdpGrowth}, dönem sonu enflasyon %${kpi.endInflation}, kamu borcu/GSYH %${kpi.endDebtToGdp}.`;
    } else {
      narrative =
        `${scenarioMeta.title} senaryosu ${startY}–${endY} ufku için kamu verileri (TCMB, TÜİK, IMF, FED, BIST/SEC/KAP) baz alınarak simüle edildi. ` +
        `Ortalama reel büyüme %${kpi.avgGdpGrowth}, dönem sonu enflasyon %${kpi.endInflation}, işsizlik %${kpi.endUnemployment} ve ` +
        `toplumsal istikrar endeksi ${kpi.endSocialStability}/100 olarak hesaplandı.`;
    }

    const highlights = [
      `Ekonomi (${startY}–${endY}): Ort. büyüme %${kpi.avgGdpGrowth} • Kişi başı GSYH $${kpi.endGdpPerCapita.toLocaleString("tr-TR")} (%${kpi.gdpPerCapitaChangePct >= 0 ? "+" : ""}${kpi.gdpPerCapitaChangePct})`,
      `Demografi & Sosyoloji: Nüfus ${kpi.endPopulationM}M • Okuryazarlık %${kpi.endLiteracyPct} • Toplumsal İstikrar ${kpi.endSocialStability}/100`,
      `Piyasalar & Şirketler: ${topMarket.name} (${topMarket.simDeltaPct >= 0 ? "+" : ""}${topMarket.simDeltaPct}%) • ${topCompany.name} (${topCompany.simDeltaPct >= 0 ? "+" : ""}${topCompany.simDeltaPct}%)`
    ];

    const suggestions =
      scenarioId === "ataturk-1945"
        ? [
            "\"Savunma harcamasını %13 yap, Türkiye II. Dünya Savaşı'na girseydi ne olurdu?\"",
            "\"Köy Enstitüleri ve dış ticaret açıklığını artırarak 1950 etkisini göster\"",
            "\"2026 yılında TCMB faizi %25'e düşerse BIST 100 ve bankalar ne olur?\""
          ]
        : [
            "Politika faizini ve vergi yükünü değiştirerek BIST 100 ve bankalar tablosunu karşılaştırın",
            "\"Sınırsız para basıp %0 enflasyonla %60 büyüyelim\" yazarak bilimsel kısıt denetimini test edin",
            "\"Harita\" sekmesinden bölgesel ekonomik/siyasi etki pinlerine tıklayın"
          ];

    return {
      targetModule: "tarih-ekonomi",
      prompt: text,
      scenarioId,
      params,
      extraFlags,
      appliedNotes,
      summary: narrative,
      simResult,
      plausibility: simResult.plausibility,
      highlights,
      suggestions
    };
  }

  function getApiKey() {
    try {
      return global.localStorage ? global.localStorage.getItem(STORAGE_KEY) || "" : "";
    } catch (_e) {
      return "";
    }
  }

  function setApiKey(key) {
    try {
      if (global.localStorage) {
        if (key && key.trim()) global.localStorage.setItem(STORAGE_KEY, key.trim());
        else global.localStorage.removeItem(STORAGE_KEY);
      }
    } catch (_e) {
      // ignore storage errors
    }
  }

  async function enrichWithGemini(promptText, localAnalysis) {
    const apiKey = getApiKey();
    if (!apiKey) return null;

    const kpi = localAnalysis.simResult ? localAnalysis.simResult.summaryKPIs : null;
    const sysPrompt =
      "Sen SimLab AI v2 bilimsel simülasyon asistanısın. Yanıtını kısa, net, akıcı Türkçe ile 3 paragrafı geçmeyecek şekilde yaz. " +
      "Bilimsel, fiziksel ve ekonomik gerçeklik sınırlarını mutlaka belirt.";

    const contextPayload = kpi
      ? `Senaryo: ${localAnalysis.simResult.scenarioMeta.title}, Gerçekçilik Skoru: ${localAnalysis.plausibility.score}/100 (${localAnalysis.plausibility.badge}), ` +
        `Ort. Büyüme: %${kpi.avgGdpGrowth}, Enflasyon: %${kpi.endInflation}, Nüfus: ${kpi.endPopulationM}M, Okuryazarlık: %${kpi.endLiteracyPct}.`
      : localAnalysis.summary;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: `${sysPrompt}\n\nBağlam: ${contextPayload}\n\nKullanıcı İsteği: ${promptText}` }]
          }
        ]
      })
    });

    if (!resp.ok) {
      throw new Error(`Gemini API HTTP ${resp.status}`);
    }
    const data = await resp.json();
    const out =
      data &&
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts &&
      data.candidates[0].content.parts[0] &&
      data.candidates[0].content.parts[0].text;
    return out ? String(out).trim() : null;
  }

  SimLab.AIBot = {
    analyzePrompt,
    getApiKey,
    setApiKey,
    enrichWithGemini
  };
})(typeof window !== "undefined" ? window : globalThis);
