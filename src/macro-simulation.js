(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});

  const MACRO_PARAM_BOUNDS = {
    startYear: { min: 1923, max: 2026, step: 1, unit: "", label: "Başlangıç Yılı" },
    horizonYears: { min: 5, max: 20, step: 1, unit: "yıl", label: "Simülasyon Ufku" },
    kurumsalIstikrar: { min: 0, max: 100, step: 1, unit: "/100", label: "Kurumsal İstikrar" },
    egitimReformu: { min: 0, max: 100, step: 1, unit: "/100", label: "Eğitim & Beşeri Sermaye" },
    savunmaHarcamasi: { min: 1, max: 18, step: 0.5, unit: "% GSYH", label: "Savunma Harcaması" },
    disTicaretAcikligi: { min: 0, max: 100, step: 1, unit: "/100", label: "Dış Ticaret Açıklığı" },
    politikaFaizi: { min: 0, max: 60, step: 1, unit: "%", label: "Politika Faizi" },
    kamuYatirimi: { min: 1, max: 20, step: 0.5, unit: "% GSYH", label: "Kamu Altyapı Yatırımı" },
    vergiYuku: { min: 10, max: 50, step: 1, unit: "%", label: "Vergi / Mali Yük" },
    kureselRisk: { min: 0, max: 100, step: 1, unit: "/100", label: "Küresel Jeopolitik Risk" },
    nufusArtisHizi: { min: -1.0, max: 3.5, step: 0.1, unit: "%", label: "Yıllık Nüfus Artışı" }
  };

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function normalizeMacroParams(raw) {
    const base = SimLab.KnowledgeBase.HISTORICAL_SCENARIOS["ataturk-1945"].defaultParams;
    const out = { ...base };
    for (const [k, b] of Object.entries(MACRO_PARAM_BOUNDS)) {
      if (raw && raw[k] !== undefined && Number.isFinite(Number(raw[k]))) {
        const v = Number(raw[k]);
        out[k] = Number(clamp(v, b.min, b.max).toFixed(b.step < 1 ? 1 : 0));
      }
    }
    return out;
  }

  function computeEntityImpact(item, drivers) {
    const rateBeta = item.rateBeta || 0;
    const growthBeta = item.growthBeta || 0;
    const riskBeta = item.riskBeta || 0;
    const opennessBeta = item.opennessBeta || 0;
    const defenseBeta = item.defenseBeta || 0;

    const rawDelta =
      drivers.rateGap * rateBeta * 0.45 +
      drivers.growthDelta * growthBeta * 2.8 +
      drivers.riskDelta * riskBeta * 0.35 +
      drivers.opennessDelta * opennessBeta * 0.28 +
      drivers.defenseDelta * defenseBeta * 1.9 +
      drivers.stabilityDelta * 0.14;

    return Number(clamp(rawDelta, -55, 85).toFixed(1));
  }

  function evaluatePlausibility(scenarioMeta, params, simResult, extraFlags) {
    const flags = extraFlags || {};
    let score = 84;
    const issues = [];

    const avgGrowth = simResult.summaryKPIs.avgGdpGrowth;
    const endInflation = simResult.summaryKPIs.endInflation;
    const endDebt = simResult.summaryKPIs.endDebtToGdp;
    const realRate = params.politikaFaizi - endInflation;

    // 1. Physical / Biological / Thermodynamic Constraints
    let physicalText =
      "Demografik artış, kaynak tüketimi ve üretim kapasitesi fiziksel/biyolojik büyüme sınırları içinde kalıyor.";
    if (flags.physicalViolation) {
      score -= 62;
      physicalText = flags.physicalViolation;
      issues.push("Fiziksel / biyolojik kısıt ihlali");
    } else if (scenarioMeta.id === "ataturk-1945") {
      score -= 18;
      physicalText =
        "Tıbbi/biyolojik açıdan 1938'deki ilerlemiş siroz tablosu nedeniyle 1945'e kadar aktif liderlik olasılığı tarihsel olarak düşük (~%15–25) kabul edilir; ancak erken tıbbi müdahale veya kurumsal devamlılık varsayımı altında fiziksel olarak olanaksız değildir.";
      issues.push("1938 tıbbi gerçekliği olasılığı sınırlar");
    } else if (params.nufusArtisHizi > 2.8) {
      score -= 14;
      physicalText =
        "Yıllık %2,8 üzeri nüfus artışı kentsel altyapı, gıda arzı ve sağlık kapasitesi üzerinde fiziksel taşıma sınırı baskısı oluşturur.";
      issues.push("Yüksek demografik taşıma baskısı");
    }

    // 2. Economic & Fiscal Consistency
    let economicText =
      "Bütçe dengesi, sermaye birikimi ve para politikası aktarım mekanizması makroekonomik özdeşliklerle tutarlıdır.";
    if (flags.economicViolation) {
      score -= 52;
      economicText = flags.economicViolation;
      issues.push("Makroekonomik özdeşlik ihlali");
    } else {
      const fiscalSpend = params.kamuYatirimi + params.savunmaHarcamasi + 11;
      const fiscalGap = fiscalSpend - params.vergiYuku;

      if (realRate < -14 && params.politikaFaizi < 15 && endInflation > 20) {
        score -= 22;
        economicText = `Derin negatif reel faiz (${realRate.toFixed(1)} puan) altında enflasyon sarmalı ve kur baskısı sertleşir; fiyat istikrarı varsayımı ekonomik açıdan zayıflar.`;
        issues.push("Negatif reel faiz dengesizliği");
      } else if (fiscalGap > 10) {
        score -= 16;
        economicText = `Kamu yatırımı + savunma harcaması (${(params.kamuYatirimi + params.savunmaHarcamasi).toFixed(1)}% GSYH) vergi tabanını aşıyor; kamu borcu %${endDebt.toFixed(1)} düzeyine tırmanarak finansman riski doğuruyor.`;
        issues.push("Yüksek mali açık / borç dinamiği");
      } else if (avgGrowth > 9.5) {
        score -= 24;
        economicText = `Ortalama %${avgGrowth.toFixed(1)} reel büyüme, Solow sermaye birikimi ve toplam faktör verimliliği sınırlarının üzerine çıkıyor; kısa süreli sıçramalar dışında sürdürülebilir değildir.`;
        issues.push("Aşırı yüksek büyüme varsayımı");
      }
    }

    // 3. Historical & Sociological Plausibility
    let sociologicalText =
      "Kurumsal kapasite, eğitim yayılımı ve dış konjonktür arasındaki denge sosyolojik eğilimlerle uyumludur.";
    if (params.egitimReformu > 85 && params.kurumsalIstikrar < 35) {
      score -= 14;
      sociologicalText =
        "Düşük kurumsal istikrar (<35) ortamında çok yüksek eğitim/yapısal reform hızının toplumsal karşılık bulması sosyolojik olarak zordur.";
      issues.push("Kurum–reform uyumsuzluğu");
    } else if (scenarioMeta.id === "ataturk-1945") {
      if (params.savunmaHarcamasi >= 11 && params.kureselRisk >= 75) {
        sociologicalText =
          "II. Dünya Savaşı'na fiilen girilmesi halinde 1938–1945 Türkiye'sinde ağır iaşe kıtlığı, yüksek can kaybı ve kalkınma projelerinde kesinti yaşanması sosyolojik olarak en yüksek olasılıklı sonuçtur.";
      } else {
        sociologicalText =
          "Aktif tarafsızlığın korunması ve Köy Enstitüleri + devletçi sanayileşmenin kesintisiz sürmesi, 1945 sonrası çok partili hayata geçişte daha yüksek okuryazarlık ve kurumsal denge üretebilir.";
      }
    } else if (params.vergiYuku >= 44 && params.kurumsalIstikrar < 45) {
      score -= 12;
      sociologicalText =
        "Yüksek vergi yükü ve zayıf kurumsal güven birleştiğinde kayıt dışı ekonomi artar ve toplumsal uyum düşer.";
      issues.push("Yüksek vergi / kayıt dışılık riski");
    }

    score = Math.round(clamp(score, 8, 97));

    let badge = "Yüksek Gerçekçilik";
    let tone = "good";
    if (score < 35) {
      badge = "Fiziksel / Ekonomik Tutarsız";
      tone = "bad";
    } else if (score < 60) {
      badge = "Düşük Olasılık — Zorlayıcı";
      tone = "warn";
    } else if (score < 78) {
      badge = "Koşullu / Olası Senaryo";
      tone = "info";
    }

    return {
      score,
      badge,
      tone,
      issues,
      pillars: [
        { title: "Fiziksel & Biyolojik Kısıtlar", body: physicalText },
        { title: "Ekonomik & Mali Tutarlılık", body: economicText },
        { title: "Tarihsel & Sosyolojik Olasılık", body: sociologicalText }
      ]
    };
  }

  function runSimulation(scenarioId, rawParams, extraFlags) {
    const KB = SimLab.KnowledgeBase;
    const scenarioMeta = KB.HISTORICAL_SCENARIOS[scenarioId] || KB.HISTORICAL_SCENARIOS["ataturk-1945"];
    const params = normalizeMacroParams(rawParams || scenarioMeta.defaultParams);
    const base = scenarioMeta.baseline;

    const years = [];
    let pop = base.populationM;
    let gdpPc = base.gdpPerCapitaUsd;
    let inflation = base.inflation;
    let unemployment = base.unemployment;
    let literacy = base.literacyPct;
    let debt = base.debtToGdp;
    let marketIdx = base.marketBase;

    const isHistorical = params.startYear <= 1955;
    const neutralRate = isHistorical ? 5.5 : 18.0;

    let growthSum = 0;

    for (let step = 0; step <= params.horizonYears; step++) {
      const year = params.startYear + step;

      // Dynamic WWII / crisis shock envelope for 1939-1945 or early horizon crisis years
      let externalShock = 0;
      if (scenarioMeta.id === "ataturk-1945") {
        if (year >= 1940 && year <= 1944) {
          externalShock = -((params.kureselRisk / 100) * 2.1 + Math.max(0, params.savunmaHarcamasi - 7) * 0.35);
        } else if (year >= 1945) {
          externalShock = 1.4; // Post-war reconstruction / Bretton Woods bounce
        }
      } else if (scenarioMeta.id === "kuresel-2008-kriz" || scenarioMeta.id === "buhran-1929") {
        if (step >= 1 && step <= 2) {
          externalShock = -(params.kureselRisk / 100) * 4.2;
        } else if (step >= 3 && step <= 5) {
          externalShock = (params.kamuYatirimi * 0.25) - 0.5;
        }
      }

      // Solow + human capital + policy growth equation
      const humanCapGain = (params.egitimReformu - 50) * 0.032;
      const instBoost = (params.kurumsalIstikrar - 55) * 0.036;
      const tradeBoost = (params.disTicaretAcikligi - 45) * 0.022;
      const publicCapBoost = Math.min(2.6, params.kamuYatirimi * 0.22) - Math.max(0, params.kamuYatirimi - 13) * 0.14;
      const taxDrag = Math.max(0, params.vergiYuku - 24) * 0.075;
      const rateTighteningDrag = Math.max(0, params.politikaFaizi - neutralRate) * 0.055;
      const defenseDrag = Math.max(0, params.savunmaHarcamasi - 4.5) * 0.26;
      const riskDrag = (params.kureselRisk / 100) * 1.45;

      let annualGrowth =
        base.baseGrowth +
        humanCapGain +
        instBoost +
        tradeBoost +
        publicCapBoost -
        taxDrag -
        rateTighteningDrag -
        defenseDrag -
        riskDrag +
        externalShock;

      if (extraFlags && typeof extraFlags.growthBonus === "number") {
        annualGrowth += extraFlags.growthBonus;
      }

      annualGrowth = clamp(annualGrowth, -8.5, 13.5);

      // Inflation dynamics (Phillips curve + Taylor rule + fiscal deficit pressure)
      const fiscalDeficit = Math.max(0, params.kamuYatirimi + params.savunmaHarcamasi + 11 - params.vergiYuku);
      const realRate = params.politikaFaizi - inflation;
      const policyPull = -realRate * 0.16;
      const demandPull = Math.max(0, annualGrowth - 3.5) * 0.55;
      const costPush = (params.kureselRisk / 100) * 3.8 + fiscalDeficit * 0.42 - (params.kurumsalIstikrar - 50) * 0.08;

      if (step > 0) {
        const targetInf = clamp(
          (isHistorical ? 3.5 : 8.5) + demandPull + costPush + policyPull * 0.5,
          -4.0,
          95.0
        );
        inflation = clamp(inflation * 0.68 + targetInf * 0.32, -5.0, 95.0);

        const okunDelta = -(annualGrowth - 2.6) * 0.34;
        const eduJobRelief = -(params.egitimReformu - 50) * 0.015;
        unemployment = clamp(unemployment + okunDelta + eduJobRelief, 2.2, 26.0);

        pop = pop * (1 + params.nufusArtisHizi / 100);
        const perCapitaGrowth = annualGrowth - params.nufusArtisHizi;
        gdpPc = Math.max(400, gdpPc * (1 + perCapitaGrowth / 100));

        const litGain = (100 - literacy) * (0.012 + (params.egitimReformu / 100) * 0.055);
        literacy = clamp(literacy + litGain, 15, 99.6);

        const debtDelta = fiscalDeficit * 0.62 - (annualGrowth - 1.5) * 0.45;
        debt = clamp(debt + debtDelta, 8, 220);

        const mktReturn =
          annualGrowth * 1.9 +
          (params.kurumsalIstikrar - 50) * 0.14 -
          Math.max(0, params.politikaFaizi - neutralRate) * 0.25 -
          (params.kureselRisk - 40) * 0.12;
        marketIdx = Math.max(20, marketIdx * (1 + mktReturn / 100));
      }

      const humanCapitalIndex = clamp(
        literacy * 0.52 + params.egitimReformu * 0.28 + params.kurumsalIstikrar * 0.2,
        12,
        98
      );
      const socialStability = clamp(
        params.kurumsalIstikrar * 0.48 +
          (100 - unemployment * 2.4) * 0.25 +
          (100 - Math.min(80, inflation)) * 0.17 -
          Math.max(0, params.vergiYuku - 32) * 0.5,
        10,
        96
      );

      if (step > 0) growthSum += annualGrowth;

      years.push({
        year,
        gdpGrowth: Number(annualGrowth.toFixed(2)),
        gdpPerCapita: Math.round(gdpPc),
        inflation: Number(inflation.toFixed(1)),
        unemployment: Number(unemployment.toFixed(1)),
        populationM: Number(pop.toFixed(2)),
        literacyPct: Number(literacy.toFixed(1)),
        humanCapitalIndex: Number(humanCapitalIndex.toFixed(1)),
        socialStability: Number(socialStability.toFixed(1)),
        debtToGdp: Number(debt.toFixed(1)),
        marketIdx: Math.round(marketIdx)
      });
    }

    const last = years[years.length - 1];
    const first = years[0];
    const avgGdpGrowth = growthSum / Math.max(1, params.horizonYears);
    const marketIndexDelta = ((last.marketIdx - first.marketIdx) / Math.max(1, first.marketIdx)) * 100;

    const summaryKPIs = {
      avgGdpGrowth: Number(avgGdpGrowth.toFixed(1)),
      endGdpPerCapita: last.gdpPerCapita,
      gdpPerCapitaChangePct: Number((((last.gdpPerCapita - first.gdpPerCapita) / first.gdpPerCapita) * 100).toFixed(1)),
      endInflation: last.inflation,
      endUnemployment: last.unemployment,
      endPopulationM: last.populationM,
      endLiteracyPct: last.literacyPct,
      endHumanCapital: last.humanCapitalIndex,
      endSocialStability: last.socialStability,
      endDebtToGdp: last.debtToGdp,
      marketIndexDelta: Number(marketIndexDelta.toFixed(1))
    };

    const drivers = {
      rateGap: params.politikaFaizi - scenarioMeta.defaultParams.politikaFaizi,
      growthDelta: avgGdpGrowth - base.baseGrowth,
      riskDelta: params.kureselRisk - scenarioMeta.defaultParams.kureselRisk,
      opennessDelta: params.disTicaretAcikligi - scenarioMeta.defaultParams.disTicaretAcikligi,
      defenseDelta: params.savunmaHarcamasi - scenarioMeta.defaultParams.savunmaHarcamasi,
      stabilityDelta: params.kurumsalIstikrar - scenarioMeta.defaultParams.kurumsalIstikrar
    };

    const governmentImpacts = KB.GOVERNMENTS.map((g) => ({
      ...g,
      simDeltaPct: computeEntityImpact(
        {
          rateBeta: g.rateSensitivity,
          growthBeta: g.growthSensitivity,
          riskBeta: g.riskSensitivity
        },
        drivers
      )
    }));

    const marketImpacts = KB.MARKETS.map((m) => ({
      ...m,
      simDeltaPct: computeEntityImpact(m, drivers)
    }));

    const fundImpacts = KB.FUNDS.map((f) => ({
      ...f,
      simDeltaPct: computeEntityImpact(f, drivers)
    }));

    const bankImpacts = KB.BANKS.map((b) => ({
      ...b,
      simDeltaPct: computeEntityImpact(b, drivers)
    }));

    const companyImpacts = KB.COMPANIES.map((c) => ({
      ...c,
      simDeltaPct: computeEntityImpact(c, drivers)
    }));

    const regionMode = isHistorical ? "historical" : "modern";
    const regionImpacts = KB.MAP_REGIONS[regionMode].map((r) => {
      const econImpact = Number(
        clamp((avgGdpGrowth * r.growthMult - 2.0) * 3.1 + drivers.stabilityDelta * 0.16 - drivers.riskDelta * 0.12 * r.riskMult, -35, 55).toFixed(1)
      );
      const demoScore = Number(
        clamp(last.humanCapitalIndex * (r.popWeight > 0 ? 1.0 : 0.92), 18, 98).toFixed(1)
      );
      const politicalRisk = Number(
        clamp(params.kureselRisk * r.riskMult - (params.kurumsalIstikrar - 50) * 0.25, 8, 96).toFixed(0)
      );
      return {
        ...r,
        econImpactPct: econImpact,
        demoScore,
        politicalRisk,
        projectedPopM: r.popWeight > 0 ? Number((last.populationM * r.popWeight).toFixed(2)) : null
      };
    });

    const partialResult = { summaryKPIs };
    const plausibility = evaluatePlausibility(scenarioMeta, params, partialResult, extraFlags);

    return {
      scenarioMeta,
      params,
      years,
      summaryKPIs,
      plausibility,
      governmentImpacts,
      marketImpacts,
      fundImpacts,
      bankImpacts,
      companyImpacts,
      regionMode,
      regionImpacts
    };
  }

  SimLab.MacroSimulation = {
    MACRO_PARAM_BOUNDS,
    normalizeMacroParams,
    runSimulation,
    evaluatePlausibility
  };
})(typeof window !== "undefined" ? window : globalThis);
