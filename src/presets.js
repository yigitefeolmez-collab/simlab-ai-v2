(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});

  const DEFAULT_JSON = {
    platform: "SimLab AI v2",
    exportedAt: "2026-12-05T21:26:52.396Z",
    activeModule: "trafik",
    parameters: {
      aracSayisi: 46,
      tepkiSuresi: 680,
      otonomOran: 15,
      hizLimiti: 80,
      city: "istanbul",
      timeSlot: "aksam",
      headway: 6,
      fare: 22,
      laneEff: 72
    }
  };

  const PARAM_BOUNDS = {
    aracSayisi: { min: 10, max: 120, step: 1, unit: "araç", label: "Araç Sayısı" },
    tepkiSuresi: { min: 200, max: 1500, step: 10, unit: "ms", label: "Tepki Süresi" },
    otonomOran: { min: 0, max: 100, step: 1, unit: "%", label: "Otonom Oran" },
    hizLimiti: { min: 30, max: 130, step: 5, unit: "km/s", label: "Hız Limiti" },
    headway: { min: 2, max: 20, step: 1, unit: "dk", label: "Sefer Aralığı" },
    fare: { min: 5, max: 60, step: 1, unit: "TL", label: "Biniş Ücreti" },
    laneEff: { min: 40, max: 100, step: 1, unit: "%", label: "Şerit Verimliliği" }
  };

  const CITIES = {
    istanbul: {
      id: "istanbul",
      name: "İstanbul",
      friction: 1.18,
      baseTransitPref: 0.36,
      demandFactor: 1.15,
      description: "Yüksek yoğunluklu metropol koridoru, güçlü metrobüs ve aktarma talebi"
    },
    ankara: {
      id: "ankara",
      name: "Ankara",
      friction: 1.04,
      baseTransitPref: 0.28,
      demandFactor: 1.0,
      description: "Geniş bulvar akışı, düzenli pik saat yükü ve dengeli toplu taşıma"
    },
    izmir: {
      id: "izmir",
      name: "İzmir",
      friction: 1.02,
      baseTransitPref: 0.31,
      demandFactor: 0.96,
      description: "Kıyı koridoru dinamiği, İZBAN/tramvay entegrasyonuna duyarlı yapı"
    },
    bursa: {
      id: "bursa",
      name: "Bursa",
      friction: 1.06,
      baseTransitPref: 0.25,
      demandFactor: 0.94,
      description: "Sanayi-merkez aksı, orta-yüksek bireysel araç bağımlılığı"
    },
    antalya: {
      id: "antalya",
      name: "Antalya",
      friction: 0.98,
      baseTransitPref: 0.22,
      demandFactor: 0.9,
      description: "Mevsimsel yük değişimleri yüksek, akıcı ana arter profili"
    }
  };

  const TIME_SLOTS = {
    sabah: {
      id: "sabah",
      name: "Sabah",
      demandMultiplier: 1.16,
      transitBoost: 0.08,
      skyTop: "#13293d",
      skyBottom: "#1e3a5f",
      asphalt: "#1c222e",
      shoulder: "#242c3b",
      headlightAlpha: 0.14,
      ambientLabel: "Sabah Yoğunluğu"
    },
    ogle: {
      id: "ogle",
      name: "Öğle",
      demandMultiplier: 0.92,
      transitBoost: 0.0,
      skyTop: "#172536",
      skyBottom: "#22344a",
      asphalt: "#212836",
      shoulder: "#2a3345",
      headlightAlpha: 0.04,
      ambientLabel: "Gün İçi Akış"
    },
    aksam: {
      id: "aksam",
      name: "Akşam",
      demandMultiplier: 1.24,
      transitBoost: 0.1,
      skyTop: "#141126",
      skyBottom: "#281c3a",
      asphalt: "#171c28",
      shoulder: "#202636",
      headlightAlpha: 0.42,
      ambientLabel: "Akşam Pik Saati"
    },
    gece: {
      id: "gece",
      name: "Gece",
      demandMultiplier: 0.68,
      transitBoost: -0.06,
      skyTop: "#090d16",
      skyBottom: "#0f172a",
      asphalt: "#111622",
      shoulder: "#181f30",
      headlightAlpha: 0.72,
      ambientLabel: "Gece Serbest Akış"
    }
  };

  const SCENARIOS = [
    {
      id: "istanbul-aksam-default",
      name: "İstanbul Akşam (Mevcut)",
      badge: "Baz",
      description: "Varsayılan JSON senaryosu: 46 araç, 680 ms tepki, %15 otonom, %72 şerit verimi.",
      parameters: { ...DEFAULT_JSON.parameters }
    },
    {
      id: "otonom-gelecek-2035",
      name: "Otonom Gelecek 2035",
      badge: "Yüksek Otonom",
      description: "%85 otonom filo, düşük tepki süresi ve optimize şerit disiplini.",
      parameters: {
        aracSayisi: 58,
        tepkiSuresi: 320,
        otonomOran: 85,
        hizLimiti: 95,
        city: "istanbul",
        timeSlot: "aksam",
        headway: 4,
        fare: 18,
        laneEff: 94
      }
    },
    {
      id: "toplu-tasima-odakli",
      name: "Toplu Taşıma Odaklı",
      badge: "Mod Geçişi",
      description: "3 dk metrobüs sefer aralığı ve 12 TL teşvik ücretiyle özel araç yükünü azaltır.",
      parameters: {
        aracSayisi: 34,
        tepkiSuresi: 620,
        otonomOran: 25,
        hizLimiti: 80,
        city: "istanbul",
        timeSlot: "aksam",
        headway: 3,
        fare: 12,
        laneEff: 86
      }
    },
    {
      id: "ankara-sabah-akisi",
      name: "Ankara Sabah Akışı",
      badge: "Bulvar",
      description: "Sabah işe gidiş saatinde orta-yüksek yoğunluklu Ankara bulvar profili.",
      parameters: {
        aracSayisi: 52,
        tepkiSuresi: 580,
        otonomOran: 20,
        hizLimiti: 90,
        city: "ankara",
        timeSlot: "sabah",
        headway: 5,
        fare: 20,
        laneEff: 82
      }
    },
    {
      id: "izmir-ogle-dengeli",
      name: "İzmir Öğle Dengeli",
      badge: "Akıcı",
      description: "Gün içi dengeli talep, yüksek şerit verimliliği ve düşük sıkışıklık.",
      parameters: {
        aracSayisi: 30,
        tepkiSuresi: 540,
        otonomOran: 30,
        hizLimiti: 80,
        city: "izmir",
        timeSlot: "ogle",
        headway: 7,
        fare: 17,
        laneEff: 91
      }
    }
  ];

  function clampNumber(value, key, warnings) {
    const bound = PARAM_BOUNDS[key];
    const num = Number(value);
    if (!Number.isFinite(num)) {
      warnings.push(`"${key}" geçerli bir sayı olmadığı için varsayılan değere (${DEFAULT_JSON.parameters[key]}) çekildi.`);
      return DEFAULT_JSON.parameters[key];
    }
    const clamped = Math.min(bound.max, Math.max(bound.min, Math.round(num)));
    if (clamped !== num) {
      warnings.push(`"${bound.label}" (${num}) izin verilen [${bound.min}–${bound.max}] aralığına (${clamped}) sabitlendi.`);
    }
    return clamped;
  }

  function validateAndNormalizePayload(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {
        ok: false,
        error: "JSON kök yapısı geçerli bir nesne olmalıdır."
      };
    }

    const sourceParams =
      raw.parameters && typeof raw.parameters === "object" && !Array.isArray(raw.parameters)
        ? raw.parameters
        : raw;

    const macroKeys = ["startYear", "kurumsalIstikrar", "egitimReformu", "politikaFaizi", "savunmaHarcamasi", "scenarioId"];
    const isMacroPayload =
      raw.activeModule === "tarih-ekonomi" ||
      (!raw.activeModule && macroKeys.some((k) => k in sourceParams));

    if (isMacroPayload) {
      const normalizedMacro = SimLab.MacroSimulation
        ? SimLab.MacroSimulation.normalizeMacroParams(sourceParams)
        : { ...sourceParams };
      const scenarioId =
        typeof raw.scenarioId === "string"
          ? raw.scenarioId
          : typeof sourceParams.scenarioId === "string"
          ? sourceParams.scenarioId
          : "ataturk-1945";

      return {
        ok: true,
        warnings: [],
        payload: {
          platform: typeof raw.platform === "string" && raw.platform.trim() ? raw.platform : "SimLab AI v2",
          exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : new Date().toISOString(),
          activeModule: "tarih-ekonomi",
          scenarioId,
          parameters: normalizedMacro
        }
      };
    }

    const numericKeys = ["aracSayisi", "tepkiSuresi", "otonomOran", "hizLimiti", "headway", "fare", "laneEff"];
    const hasAnyKnownKey =
      numericKeys.some((k) => k in sourceParams) || "city" in sourceParams || "timeSlot" in sourceParams;

    if (!hasAnyKnownKey) {
      return {
        ok: false,
        error: "JSON içinde SimLab parametreleri ('trafik' veya 'tarih-ekonomi') bulunamadı."
      };
    }

    if (raw.activeModule && raw.activeModule !== "trafik") {
      return {
        ok: false,
        error: `Desteklenmeyen modül: "${raw.activeModule}". Desteklenen modüller: "trafik", "tarih-ekonomi".`
      };
    }

    const warnings = [];
    const normalized = { ...DEFAULT_JSON.parameters };

    for (const key of numericKeys) {
      if (key in sourceParams) {
        normalized[key] = clampNumber(sourceParams[key], key, warnings);
      } else {
        warnings.push(`Eksik parametre "${key}" varsayılan değerle (${normalized[key]}) tamamlandı.`);
      }
    }

    const rawCity = typeof sourceParams.city === "string" ? sourceParams.city.trim().toLowerCase() : "";
    if (rawCity && CITIES[rawCity]) {
      normalized.city = rawCity;
    } else if (rawCity) {
      warnings.push(`Bilinmeyen şehir "${sourceParams.city}" yerine "istanbul" kullanıldı.`);
      normalized.city = "istanbul";
    }

    const rawTimeSlot = typeof sourceParams.timeSlot === "string" ? sourceParams.timeSlot.trim().toLowerCase() : "";
    if (rawTimeSlot && TIME_SLOTS[rawTimeSlot]) {
      normalized.timeSlot = rawTimeSlot;
    } else if (rawTimeSlot) {
      warnings.push(`Bilinmeyen zaman dilimi "${sourceParams.timeSlot}" yerine "aksam" kullanıldı.`);
      normalized.timeSlot = "aksam";
    }

    return {
      ok: true,
      warnings,
      payload: {
        platform: typeof raw.platform === "string" && raw.platform.trim() ? raw.platform : "SimLab AI v2",
        exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : new Date().toISOString(),
        activeModule: "trafik",
        parameters: normalized
      }
    };
  }

  function buildExportPayload(params, exportedAtOverride, moduleOverride, scenarioIdOverride) {
    if (moduleOverride === "tarih-ekonomi") {
      const normalizedMacro = SimLab.MacroSimulation
        ? SimLab.MacroSimulation.normalizeMacroParams(params)
        : { ...(params || {}) };
      return {
        platform: "SimLab AI v2",
        exportedAt: exportedAtOverride || new Date().toISOString(),
        activeModule: "tarih-ekonomi",
        scenarioId: scenarioIdOverride || "ataturk-1945",
        parameters: normalizedMacro
      };
    }

    const safe = { ...DEFAULT_JSON.parameters };
    const warnings = [];
    for (const key of Object.keys(PARAM_BOUNDS)) {
      if (params && key in params) {
        safe[key] = clampNumber(params[key], key, warnings);
      }
    }
    if (params && params.city && CITIES[params.city]) {
      safe.city = params.city;
    }
    if (params && params.timeSlot && TIME_SLOTS[params.timeSlot]) {
      safe.timeSlot = params.timeSlot;
    }

    return {
      platform: "SimLab AI v2",
      exportedAt: exportedAtOverride || new Date().toISOString(),
      activeModule: "trafik",
      parameters: safe
    };
  }

  SimLab.Presets = {
    DEFAULT_JSON,
    PARAM_BOUNDS,
    CITIES,
    TIME_SLOTS,
    SCENARIOS,
    validateAndNormalizePayload,
    buildExportPayload
  };
})(typeof window !== "undefined" ? window : globalThis);
