(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});
  const TOMTOM_STORAGE_KEY = "simlab_tomtom_api_key";

  const CITY_COORDS = {
    istanbul: { lat: 41.0082, lng: 28.9784, name: "İstanbul" },
    ankara: { lat: 39.9334, lng: 32.8597, name: "Ankara" },
    izmir: { lat: 38.4237, lng: 27.1428, name: "İzmir" },
    bursa: { lat: 40.1885, lng: 29.061, name: "Bursa" },
    antalya: { lat: 36.8969, lng: 30.7133, name: "Antalya" }
  };

  const WMO_LABELS = {
    0: "Açık Güneşli / Berrak",
    1: "Az Bulutlu",
    2: "Parçalı Bulutlu",
    3: "Çok Bulutlu",
    45: "Sisli",
    48: "Yoğun Kırağı Sisi",
    51: "Hafif Çisenti",
    53: "Orta Çisenti",
    55: "Yoğun Çisenti",
    61: "Hafif Yağmurlu",
    63: "Yağmurlu",
    65: "Şiddetli Yağmurlu",
    71: "Hafif Karlı",
    73: "Kar Yağışlı",
    75: "Yoğun Karlı",
    80: "Sağanak Yağışlı",
    81: "Kuvvetli Sağanak",
    82: "Şiddetli Sağanak",
    95: "Gök Gürültülü Fırtına"
  };

  async function fetchJsonSafe(url, timeoutMs) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs || 9000) : null;
    try {
      const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return await resp.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchLiveFx() {
    try {
      const data = await fetchJsonSafe("https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY,EUR,GBP,JPY", 8000);
      if (data && data.rates && Number.isFinite(data.rates.TRY)) {
        const usdTry = Number(data.rates.TRY);
        const eurPerUsd = Number(data.rates.EUR);
        const eurTry = eurPerUsd > 0 ? usdTry / eurPerUsd : null;
        return {
          ok: true,
          source: "Frankfurter (ECB)",
          date: data.date || new Date().toISOString().slice(0, 10),
          usdTry: Number(usdTry.toFixed(4)),
          eurTry: eurTry ? Number(eurTry.toFixed(4)) : null,
          eurUsd: eurPerUsd > 0 ? Number((1 / eurPerUsd).toFixed(4)) : null,
          gbpUsd: data.rates.GBP > 0 ? Number((1 / data.rates.GBP).toFixed(4)) : null,
          usdJpy: Number.isFinite(data.rates.JPY) ? Number(data.rates.JPY.toFixed(2)) : null
        };
      }
    } catch (_e) {
      // Fallback below
    }

    try {
      const data = await fetchJsonSafe("https://open.er-api.com/v6/latest/USD", 8000);
      if (data && data.rates && Number.isFinite(data.rates.TRY)) {
        const usdTry = Number(data.rates.TRY);
        const eurPerUsd = Number(data.rates.EUR);
        return {
          ok: true,
          source: "ExchangeRate-API",
          date: new Date().toISOString().slice(0, 10),
          usdTry: Number(usdTry.toFixed(4)),
          eurTry: eurPerUsd > 0 ? Number((usdTry / eurPerUsd).toFixed(4)) : null,
          eurUsd: eurPerUsd > 0 ? Number((1 / eurPerUsd).toFixed(4)) : null,
          gbpUsd: data.rates.GBP > 0 ? Number((1 / data.rates.GBP).toFixed(4)) : null,
          usdJpy: Number.isFinite(data.rates.JPY) ? Number(data.rates.JPY.toFixed(2)) : null
        };
      }
    } catch (_e2) {
      // Ignore offline error
    }
    return { ok: false };
  }

  async function fetchWorldBankIndicator(indicatorCode) {
    const url = `https://api.worldbank.org/v2/country/TUR;USA;DEU;CHN;JPN;GBR/indicator/${indicatorCode}?format=json&mrv=1&per_page=20`;
    const json = await fetchJsonSafe(url, 10000);
    if (!Array.isArray(json) || !Array.isArray(json[1])) return {};
    const out = {};
    for (const row of json[1]) {
      if (row && row.countryiso3code && row.value !== null && row.value !== undefined) {
        out[row.countryiso3code] = {
          value: Number(row.value),
          year: row.date
        };
      }
    }
    return out;
  }

  async function fetchWorldBankMacro() {
    const ISO_TO_GOV = { TUR: "tr", USA: "us", DEU: "eu", CHN: "cn", JPN: "jp", GBR: "uk" };
    try {
      const [gdpRes, infRes, unempRes, popRes] = await Promise.allSettled([
        fetchWorldBankIndicator("NY.GDP.MKTP.CD"),
        fetchWorldBankIndicator("FP.CPI.TOTL.ZG"),
        fetchWorldBankIndicator("SL.UEM.TOTL.ZS"),
        fetchWorldBankIndicator("SP.POP.TOTL")
      ]);

      const gdp = gdpRes.status === "fulfilled" ? gdpRes.value : {};
      const inf = infRes.status === "fulfilled" ? infRes.value : {};
      const unemp = unempRes.status === "fulfilled" ? unempRes.value : {};
      const pop = popRes.status === "fulfilled" ? popRes.value : {};

      const byGovId = {};
      for (const [iso, govId] of Object.entries(ISO_TO_GOV)) {
        if (gdp[iso] || inf[iso] || unemp[iso] || pop[iso]) {
          byGovId[govId] = {
            gdpUsd: gdp[iso] ? gdp[iso].value : null,
            gdpYear: gdp[iso] ? gdp[iso].year : null,
            inflation: inf[iso] ? Number(inf[iso].value.toFixed(1)) : null,
            infYear: inf[iso] ? inf[iso].year : null,
            unemployment: unemp[iso] ? Number(unemp[iso].value.toFixed(1)) : null,
            unempYear: unemp[iso] ? unemp[iso].year : null,
            population: pop[iso] ? pop[iso].value : null,
            popYear: pop[iso] ? pop[iso].year : null
          };
        }
      }

      return { ok: Object.keys(byGovId).length > 0, byGovId };
    } catch (_err) {
      return { ok: false, byGovId: {} };
    }
  }

  async function fetchMarketSnapshot() {
    try {
      const data = await fetchJsonSafe(`./data/live-market-data.json?t=${Date.now()}`, 7000);
      if (data && data.quotes) {
        return { ok: true, ...data };
      }
    } catch (_err) {
      // ignore if file:// or unreachable
    }
    return { ok: false, quotes: {} };
  }

  function getIstanbulTimeSlot() {
    try {
      const hourStr = new Intl.DateTimeFormat("tr-TR", {
        timeZone: "Europe/Istanbul",
        hour: "2-digit",
        hour12: false
      }).format(new Date());
      const hmStr = new Intl.DateTimeFormat("tr-TR", {
        timeZone: "Europe/Istanbul",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(new Date());
      const h = Number(hourStr);
      let timeSlot = "ogle";
      if (h >= 6 && h <= 10) timeSlot = "sabah";
      else if (h >= 11 && h <= 16) timeSlot = "ogle";
      else if (h >= 17 && h <= 21) timeSlot = "aksam";
      else timeSlot = "gece";
      return { hour: h, hmStr, timeSlot };
    } catch (_e) {
      return { hour: 12, hmStr: "--:--", timeSlot: "ogle" };
    }
  }

  async function fetchCityWeather(cityId) {
    const coord = CITY_COORDS[cityId] || CITY_COORDS.istanbul;
    const localClock = getIstanbulTimeSlot();
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${coord.lat}&longitude=${coord.lng}` +
        `&current=temperature_2m,precipitation,rain,snowfall,weather_code,wind_speed_10m,is_day&timezone=Europe%2FIstanbul`;
      const data = await fetchJsonSafe(url, 8000);
      const cur = data && data.current;
      if (!cur) throw new Error("Missing current weather");

      const code = Number(cur.weather_code || 0);
      const label = WMO_LABELS[code] || "Değişken Bulutlu";
      const tempC = Number(cur.temperature_2m);
      const rainMm = Number(cur.rain || 0);
      const snowCm = Number(cur.snowfall || 0);
      const windKmh = Number(cur.wind_speed_10m || 0);

      // Physics-based traffic calibration from live weather + time
      let lanePenalty = 0;
      let reactPenalty = 0;
      if (snowCm > 0 || (code >= 71 && code <= 75)) {
        lanePenalty = 24;
        reactPenalty = 160;
      } else if (rainMm > 2 || code >= 80 || code === 65) {
        lanePenalty = 16;
        reactPenalty = 110;
      } else if (rainMm > 0 || code === 51 || code === 61 || code === 63) {
        lanePenalty = 9;
        reactPenalty = 65;
      } else if (code === 45 || code === 48) {
        lanePenalty = 12;
        reactPenalty = 130;
      }
      if (windKmh > 40) lanePenalty += 4;
      if (localClock.timeSlot === "aksam" || localClock.timeSlot === "sabah") {
        lanePenalty += 8;
      }

      const suggestedLaneEff = Math.max(45, Math.min(96, 90 - lanePenalty));
      const suggestedTepkiSuresi = Math.max(480, Math.min(1150, 560 + reactPenalty));

      return {
        ok: true,
        cityId,
        cityName: coord.name,
        tempC: Number(tempC.toFixed(1)),
        windKmh: Math.round(windKmh),
        weatherCode: code,
        weatherLabel: label,
        localTime: localClock.hmStr,
        suggestedTimeSlot: localClock.timeSlot,
        suggestedLaneEff,
        suggestedTepkiSuresi
      };
    } catch (_err) {
      return {
        ok: false,
        cityId,
        cityName: coord.name,
        localTime: localClock.hmStr,
        suggestedTimeSlot: localClock.timeSlot
      };
    }
  }

  function getTomTomKey() {
    try {
      return global.localStorage ? global.localStorage.getItem(TOMTOM_STORAGE_KEY) || "" : "";
    } catch (_e) {
      return "";
    }
  }

  function setTomTomKey(key) {
    try {
      if (global.localStorage) {
        if (key && key.trim()) global.localStorage.setItem(TOMTOM_STORAGE_KEY, key.trim());
        else global.localStorage.removeItem(TOMTOM_STORAGE_KEY);
      }
    } catch (_e) {
      // ignore
    }
  }

  async function fetchTomTomFlow(cityId, apiKey) {
    const key = apiKey || getTomTomKey();
    if (!key) return { ok: false, reason: "no_key" };
    const coord = CITY_COORDS[cityId] || CITY_COORDS.istanbul;
    try {
      const url = `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=${coord.lat},${coord.lng}&key=${encodeURIComponent(key)}`;
      const data = await fetchJsonSafe(url, 8000);
      const seg = data && data.flowSegmentData;
      if (!seg || !Number.isFinite(seg.currentSpeed)) throw new Error("Invalid TomTom response");
      return {
        ok: true,
        currentSpeed: Math.round(seg.currentSpeed),
        freeFlowSpeed: Math.round(seg.freeFlowSpeed || 80),
        confidence: seg.confidence
      };
    } catch (err) {
      return { ok: false, reason: err.message };
    }
  }

  function pickWikipediaTopic(scenarioId, promptText) {
    const t = String(promptText || "").toLowerCase();
    if (t.includes("köy enstitü") || t.includes("koy enstitu")) return "Köy_Enstitüleri";
    if (t.includes("atatürk") || t.includes("ataturk") || scenarioId === "ataturk-1945") {
      return "Mustafa_Kemal_Atatürk";
    }
    if (t.includes("1929") || t.includes("buhran") || scenarioId === "buhran-1929") {
      return "1929_Dünya_Ekonomik_Bunalımı";
    }
    if (t.includes("2008") || t.includes("lehman") || scenarioId === "kuresel-2008-kriz") {
      return "2008_Küresel_Ekonomik_Krizi";
    }
    if (t.includes("yapay zeka") || scenarioId === "kuresel-ai-2030") {
      return "Yapay_zekâ";
    }
    if (t.includes("bist") || t.includes("borsa")) return "Borsa_İstanbul";
    return "Türkiye_Cumhuriyeti_Merkez_Bankası";
  }

  async function fetchWikipediaSummary(topicTitle) {
    try {
      const url = `https://tr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topicTitle)}`;
      const data = await fetchJsonSafe(url, 8000);
      if (!data || !data.extract) throw new Error("Empty Wikipedia summary");
      return {
        ok: true,
        title: data.title || topicTitle.replace(/_/g, " "),
        description: data.description || "",
        extract: data.extract,
        pageUrl:
          (data.content_urls && data.content_urls.desktop && data.content_urls.desktop.page) ||
          `https://tr.wikipedia.org/wiki/${encodeURIComponent(topicTitle)}`
      };
    } catch (_err) {
      return { ok: false };
    }
  }

  function formatUsdGdp(val) {
    if (!Number.isFinite(val)) return null;
    if (val >= 1e12) return `$${(val / 1e12).toFixed(2)} Trilyon`;
    if (val >= 1e9) return `$${(val / 1e9).toFixed(0)} Milyar`;
    return `$${val.toLocaleString("tr-TR")}`;
  }

  function formatPrice(q) {
    if (!q || !Number.isFinite(q.price)) return null;
    const chSign = q.changePct >= 0 ? "+" : "";
    return `${q.price.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${q.currency} (${chSign}${q.changePct}%)`;
  }

  function applyLiveDataToKnowledgeBase(bundle) {
    const KB = SimLab.KnowledgeBase;
    if (!KB || !bundle) return;

    // 1. World Bank Official Macro -> GOVERNMENTS + Turkey 2026 baseline
    if (bundle.worldBank && bundle.worldBank.ok) {
      const byGov = bundle.worldBank.byGovId;
      for (const gov of KB.GOVERNMENTS) {
        const live = byGov[gov.id];
        if (!live) continue;
        if (live.gdpUsd) {
          gov.gdpRef = `${formatUsdGdp(live.gdpUsd)} (${live.gdpYear})`;
        }
        if (live.inflation !== null) {
          gov.inflationRef = `%${live.inflation} (${live.infYear})`;
        }
        if (live.unemployment !== null) {
          gov.unemploymentRef = `%${live.unemployment} (${live.unempYear})`;
        }
        gov.source = `World Bank Open Data (Canlı)`;
        gov.isLive = true;
      }

      const trLive = byGov.tr;
      if (trLive && KB.HISTORICAL_SCENARIOS["turkiye-2026-makro"]) {
        const base = KB.HISTORICAL_SCENARIOS["turkiye-2026-makro"].baseline;
        if (trLive.population) base.populationM = Number((trLive.population / 1e6).toFixed(2));
        if (trLive.unemployment !== null) base.unemployment = trLive.unemployment;
        if (trLive.inflation !== null && trLive.inflation > 0) base.inflation = trLive.inflation;
      }
    }

    // 2. Market Snapshot -> MARKETS, BANKS, COMPANIES
    const quotes = bundle.marketSnapshot && bundle.marketSnapshot.ok ? bundle.marketSnapshot.quotes : {};
    const fetchedDate =
      bundle.marketSnapshot && bundle.marketSnapshot.fetchedAt
        ? bundle.marketSnapshot.fetchedAt.slice(0, 16).replace("T", " ") + " UTC"
        : null;

    for (const m of KB.MARKETS) {
      const q = quotes[m.id];
      if (q) {
        m.refValue = formatPrice(q);
        m.liveChangePct = q.changePct;
        m.source = `Canlı Piyasa (${fetchedDate || q.symbol})`;
        m.isLive = true;
      }
    }

    // Override USD/TRY directly from browser-live Frankfurter/ER-API if available
    if (bundle.fx && bundle.fx.ok && bundle.fx.usdTry) {
      const usdTryEntry = KB.MARKETS.find((x) => x.id === "usdtry");
      if (usdTryEntry) {
        usdTryEntry.refValue = `${bundle.fx.usdTry.toFixed(4)} TRY (Anlık ${bundle.fx.source})`;
        usdTryEntry.isLive = true;
        usdTryEntry.source = `${bundle.fx.source} (${bundle.fx.date})`;
      }
    }

    for (const b of KB.BANKS) {
      const q = quotes[b.id];
      if (q) {
        b.refMetric = `Hisse: ${formatPrice(q)}`;
        b.isLive = true;
      }
    }

    for (const c of KB.COMPANIES) {
      const q = quotes[c.id];
      if (q) {
        c.refMetric = `Hisse: ${formatPrice(q)}`;
        c.isLive = true;
      }
    }

    if (quotes.bist100 && KB.HISTORICAL_SCENARIOS["turkiye-2026-makro"]) {
      KB.HISTORICAL_SCENARIOS["turkiye-2026-makro"].baseline.marketBase = Math.round(quotes.bist100.price);
    }
  }

  async function loadAllLiveData() {
    const [fxRes, mktRes] = await Promise.allSettled([
      fetchLiveFx(),
      fetchMarketSnapshot()
    ]);

    const fx = fxRes.status === "fulfilled" ? fxRes.value : { ok: false };
    const marketSnapshot = mktRes.status === "fulfilled" ? mktRes.value : { ok: false, quotes: {} };
    const wbMap = marketSnapshot && marketSnapshot.worldBank ? marketSnapshot.worldBank : {};

    const bundle = {
      fx,
      worldBank: { ok: Object.keys(wbMap).length > 0, byGovId: wbMap },
      marketSnapshot,
      loadedAt: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })
    };

    applyLiveDataToKnowledgeBase(bundle);
    return bundle;
  }

  SimLab.LiveData = {
    loadAllLiveData,
    fetchLiveFx,
    fetchWorldBankMacro,
    fetchMarketSnapshot,
    fetchCityWeather,
    fetchTomTomFlow,
    getTomTomKey,
    setTomTomKey,
    pickWikipediaTopic,
    fetchWikipediaSummary,
    applyLiveDataToKnowledgeBase
  };
})(typeof window !== "undefined" ? window : globalThis);
