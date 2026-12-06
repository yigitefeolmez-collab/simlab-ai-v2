(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});

  document.addEventListener("DOMContentLoaded", () => {
    const Presets = SimLab.Presets;
    const KB = SimLab.KnowledgeBase;
    const Macro = SimLab.MacroSimulation;
    const AIBot = SimLab.AIBot;
    const ChartsTables = SimLab.ChartsTables;
    const LiveData = SimLab.LiveData;

    let latestCityWeather = null;
    let lastWikiTopic = "";

    // ---------------------------------------------------------
    // 1. State Initialization
    // ---------------------------------------------------------
    let activeTab = "ai";
    let macroScenarioId = "ataturk-1945";
    let macroParams = { ...KB.HISTORICAL_SCENARIOS[macroScenarioId].defaultParams };
    let macroExtraFlags = {};
    let lastMacroResult = null;
    let activeTableCat = "governments";

    const sim = new SimLab.TrafficSimulation(Presets.DEFAULT_JSON.parameters);
    const analytics = new SimLab.AnalyticsEngine();
    let currentTrafficParams = { ...Presets.DEFAULT_JSON.parameters };
    let isPlaying = true;
    let simSpeed = 1;
    let lastFrameTs = null;
    let lastDomUpdate = 0;
    let lastInsightsKey = "";
    let lastKpis = null;

    // ---------------------------------------------------------
    // 2. DOM References
    // ---------------------------------------------------------
    const el = {
      activeModuleBadge: document.getElementById("activeModuleBadge"),
      tabBtns: Array.from(document.querySelectorAll(".tab-btn")),
      tabPanels: {
        ai: document.getElementById("tab-ai"),
        map: document.getElementById("tab-map"),
        charts: document.getElementById("tab-charts"),
        traffic: document.getElementById("tab-traffic")
      },
      btnThemeToggle: document.getElementById("btnThemeToggle"),
      btnGeminiModal: document.getElementById("btnGeminiModal"),
      geminiBtnLabel: document.getElementById("geminiBtnLabel"),

      // Live Ticker Bar
      liveStatusDot: document.getElementById("liveStatusDot"),
      liveStatusText: document.getElementById("liveStatusText"),
      tickUsdTry: document.getElementById("tickUsdTry"),
      tickEurTry: document.getElementById("tickEurTry"),
      tickBist: document.getElementById("tickBist"),
      tickSp500: document.getElementById("tickSp500"),
      tickGold: document.getElementById("tickGold"),
      tickBrent: document.getElementById("tickBrent"),
      btnRefreshLiveData: document.getElementById("btnRefreshLiveData"),

      // AI Tab
      aiPromptInput: document.getElementById("aiPromptInput"),
      btnRunAi: document.getElementById("btnRunAi"),
      chipBtns: Array.from(document.querySelectorAll(".chip-btn")),
      macroScenarioSelect: document.getElementById("macroScenarioSelect"),
      macroScenarioDesc: document.getElementById("macroScenarioDesc"),
      macroScenarioSource: document.getElementById("macroScenarioSource"),
      macroSlidersContainer: document.getElementById("macroSlidersContainer"),
      btnResetMacro: document.getElementById("btnResetMacro"),

      plausibilityCard: document.getElementById("plausibilityCard"),
      plausibilityBadge: document.getElementById("plausibilityBadge"),
      plausibilityScore: document.getElementById("plausibilityScore"),
      plausibilityPillars: document.getElementById("plausibilityPillars"),
      btnJumpMap: document.getElementById("btnJumpMap"),
      btnJumpCharts: document.getElementById("btnJumpCharts"),

      mkpiGrowth: document.getElementById("mkpiGrowth"),
      mkpiHorizonLabel: document.getElementById("mkpiHorizonLabel"),
      mkpiGdpPc: document.getElementById("mkpiGdpPc"),
      mkpiGdpPcChange: document.getElementById("mkpiGdpPcChange"),
      mkpiInflation: document.getElementById("mkpiInflation"),
      mkpiDebt: document.getElementById("mkpiDebt"),
      mkpiPop: document.getElementById("mkpiPop"),
      mkpiUnemp: document.getElementById("mkpiUnemp"),
      mkpiLiteracy: document.getElementById("mkpiLiteracy"),
      mkpiHumanCap: document.getElementById("mkpiHumanCap"),
      mkpiStability: document.getElementById("mkpiStability"),
      mkpiStabDot: document.getElementById("mkpiStabDot"),
      mkpiMarketDelta: document.getElementById("mkpiMarketDelta"),

      aiModeTag: document.getElementById("aiModeTag"),
      aiSummaryText: document.getElementById("aiSummaryText"),
      aiGeminiExtra: document.getElementById("aiGeminiExtra"),
      aiHighlightsList: document.getElementById("aiHighlightsList"),
      aiAppliedNotes: document.getElementById("aiAppliedNotes"),
      aiSuggestionsBox: document.getElementById("aiSuggestionsBox"),
      wikiTitle: document.getElementById("wikiTitle"),
      wikiDesc: document.getElementById("wikiDesc"),
      wikiExtract: document.getElementById("wikiExtract"),
      wikiLink: document.getElementById("wikiLink"),

      // Map Tab
      leafletMap: document.getElementById("leafletMap"),
      mapFallbackCanvas: document.getElementById("mapFallbackCanvas"),
      mapRegionDrawer: document.getElementById("mapRegionDrawer"),
      layerPills: Array.from(document.querySelectorAll(".layer-pill")),
      btnMapTurkey: document.getElementById("btnMapTurkey"),
      btnMapGlobal: document.getElementById("btnMapGlobal"),

      // Charts & Tables Tab
      macroEconCanvas: document.getElementById("macroEconCanvas"),
      macroDemoCanvas: document.getElementById("macroDemoCanvas"),
      macroMarketCanvas: document.getElementById("macroMarketCanvas"),
      tableTabs: Array.from(document.querySelectorAll(".table-tab")),
      tableSearchInput: document.getElementById("tableSearchInput"),
      publicDataTableWrap: document.getElementById("publicDataTableWrap"),

      // Traffic Tab
      btnPlayPause: document.getElementById("btnPlayPause"),
      playPauseIcon: document.getElementById("playPauseIcon"),
      playPauseText: document.getElementById("playPauseText"),
      btnReset: document.getElementById("btnReset"),
      speedBtns: Array.from(document.querySelectorAll(".speed-btn")),
      btnBaseline: document.getElementById("btnBaseline"),
      baselineBtnText: document.getElementById("baselineBtnText"),
      baselineBadge: document.getElementById("baselineBadge"),
      btnImportJson: document.getElementById("btnImportJson"),
      btnExportJson: document.getElementById("btnExportJson"),
      btnCopyJson: document.getElementById("btnCopyJson"),
      scenarioList: document.getElementById("scenarioList"),
      selectCity: document.getElementById("selectCity"),
      cityDesc: document.getElementById("cityDesc"),
      timeBtns: Array.from(document.querySelectorAll(".time-btn")),
      rangeAracSayisi: document.getElementById("rangeAracSayisi"),
      valAracSayisi: document.getElementById("valAracSayisi"),
      rangeTepkiSuresi: document.getElementById("rangeTepkiSuresi"),
      valTepkiSuresi: document.getElementById("valTepkiSuresi"),
      rangeOtonomOran: document.getElementById("rangeOtonomOran"),
      valOtonomOran: document.getElementById("valOtonomOran"),
      rangeHizLimiti: document.getElementById("rangeHizLimiti"),
      valHizLimiti: document.getElementById("valHizLimiti"),
      rangeLaneEff: document.getElementById("rangeLaneEff"),
      valLaneEff: document.getElementById("valLaneEff"),
      rangeHeadway: document.getElementById("rangeHeadway"),
      valHeadway: document.getElementById("valHeadway"),
      rangeFare: document.getElementById("rangeFare"),
      valFare: document.getElementById("valFare"),
      kpiAvgSpeed: document.getElementById("kpiAvgSpeed"),
      dotAvgSpeed: document.getElementById("dotAvgSpeed"),
      deltaAvgSpeed: document.getElementById("deltaAvgSpeed"),
      kpiCongestion: document.getElementById("kpiCongestion"),
      dotCongestion: document.getElementById("dotCongestion"),
      deltaCongestion: document.getElementById("deltaCongestion"),
      kpiThroughput: document.getElementById("kpiThroughput"),
      deltaThroughput: document.getElementById("deltaThroughput"),
      kpiTransitShare: document.getElementById("kpiTransitShare"),
      deltaTransitShare: document.getElementById("deltaTransitShare"),
      kpiTravelTime: document.getElementById("kpiTravelTime"),
      dotTravelTime: document.getElementById("dotTravelTime"),
      deltaTravelTime: document.getElementById("deltaTravelTime"),
      kpiCo2: document.getElementById("kpiCo2"),
      kpiSafetyScore: document.getElementById("kpiSafetyScore"),
      dotSafety: document.getElementById("dotSafety"),
      deltaCo2: document.getElementById("deltaCo2"),
      simSubtitle: document.getElementById("simSubtitle"),
      simCanvas: document.getElementById("simCanvas"),
      chartCanvas: document.getElementById("chartCanvas"),
      overlaySimTime: document.getElementById("overlaySimTime"),
      overlayBusInfo: document.getElementById("overlayBusInfo"),
      overlayBrakeWaves: document.getElementById("overlayBrakeWaves"),
      insightsList: document.getElementById("insightsList"),
      jsonPreviewToggle: document.getElementById("jsonPreviewToggle"),
      jsonToggleArrow: document.getElementById("jsonToggleArrow"),
      jsonPreviewBody: document.getElementById("jsonPreviewBody"),
      jsonPreviewCode: document.getElementById("jsonPreviewCode"),

      // Traffic Live Weather & TomTom
      trafficLiveSummary: document.getElementById("trafficLiveSummary"),
      tomtomFlowBadge: document.getElementById("tomtomFlowBadge"),
      btnApplyLiveWeather: document.getElementById("btnApplyLiveWeather"),
      btnTomTomModal: document.getElementById("btnTomTomModal"),
      tomtomModal: document.getElementById("tomtomModal"),
      btnCloseTomTomModal: document.getElementById("btnCloseTomTomModal"),
      btnCancelTomTomModal: document.getElementById("btnCancelTomTomModal"),
      btnSaveTomTomKey: document.getElementById("btnSaveTomTomKey"),
      tomtomKeyInput: document.getElementById("tomtomKeyInput"),

      // Modals & Toast
      importModal: document.getElementById("importModal"),
      btnCloseModal: document.getElementById("btnCloseModal"),
      btnCancelModal: document.getElementById("btnCancelModal"),
      btnApplyImport: document.getElementById("btnApplyImport"),
      importFileInput: document.getElementById("importFileInput"),
      importFileName: document.getElementById("importFileName"),
      importTextarea: document.getElementById("importTextarea"),
      importFeedback: document.getElementById("importFeedback"),

      geminiModal: document.getElementById("geminiModal"),
      btnCloseGeminiModal: document.getElementById("btnCloseGeminiModal"),
      btnCancelGeminiModal: document.getElementById("btnCancelGeminiModal"),
      btnSaveGeminiKey: document.getElementById("btnSaveGeminiKey"),
      geminiKeyInput: document.getElementById("geminiKeyInput"),

      toastContainer: document.getElementById("toastContainer")
    };

    const mapView = new SimLab.MapView({
      containerEl: el.leafletMap,
      fallbackCanvas: el.mapFallbackCanvas,
      drawerEl: el.mapRegionDrawer
    });

    function showToast(message, type) {
      const toast = document.createElement("div");
      toast.className = `toast ${type ? "toast-" + type : ""}`;
      toast.textContent = message;
      el.toastContainer.appendChild(toast);
      setTimeout(() => toast.remove(), 3200);
    }

    // ---------------------------------------------------------
    // 3. Navigation & Theme
    // ---------------------------------------------------------
    function switchTab(tabName) {
      activeTab = tabName;
      el.tabBtns.forEach((b) => {
        const isOn = b.dataset.tab === tabName;
        b.classList.toggle("active", isOn);
        b.setAttribute("aria-selected", String(isOn));
      });
      Object.entries(el.tabPanels).forEach(([k, panel]) => {
        if (panel) panel.classList.toggle("active", k === tabName);
      });

      el.activeModuleBadge.textContent =
        tabName === "traffic" ? "Modül: Trafik" : "Modül: Tarih & Ekonomi AI";

      if (tabName === "map") {
        mapView.invalidateSize();
        if (lastMacroResult) mapView.update(lastMacroResult);
      } else if (tabName === "charts" && lastMacroResult) {
        ChartsTables.renderAllCharts(
          {
            econCanvas: el.macroEconCanvas,
            demoCanvas: el.macroDemoCanvas,
            marketCanvas: el.macroMarketCanvas
          },
          lastMacroResult
        );
        ChartsTables.renderPublicTable(
          el.publicDataTableWrap,
          activeTableCat,
          el.tableSearchInput.value,
          lastMacroResult
        );
      } else if (tabName === "traffic") {
        renderSimulationCanvas();
        renderChartCanvas();
      }
    }

    el.tabBtns.forEach((b) => {
      b.addEventListener("click", () => switchTab(b.dataset.tab));
    });
    el.btnJumpMap.addEventListener("click", () => switchTab("map"));
    el.btnJumpCharts.addEventListener("click", () => switchTab("charts"));

    el.btnThemeToggle.addEventListener("click", () => {
      const curr = document.documentElement.getAttribute("data-theme") || "light";
      const next = curr === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      el.btnThemeToggle.textContent = next === "light" ? "🌙 Koyu Mod" : "☀️ Açık Mod";
      if (activeTab === "charts" && lastMacroResult) {
        ChartsTables.renderAllCharts(
          {
            econCanvas: el.macroEconCanvas,
            demoCanvas: el.macroDemoCanvas,
            marketCanvas: el.macroMarketCanvas
          },
          lastMacroResult
        );
      }
    });

    // ---------------------------------------------------------
    // 4. Macro / Historical AI Simulator Logic
    // ---------------------------------------------------------
    function populateMacroScenarios() {
      el.macroScenarioSelect.innerHTML = "";
      for (const sc of Object.values(KB.HISTORICAL_SCENARIOS)) {
        const opt = document.createElement("option");
        opt.value = sc.id;
        opt.textContent = `${sc.title}`;
        el.macroScenarioSelect.appendChild(opt);
      }
      el.macroScenarioSelect.value = macroScenarioId;
    }

    function buildMacroSliders() {
      el.macroSlidersContainer.innerHTML = "";
      for (const [key, bound] of Object.entries(Macro.MACRO_PARAM_BOUNDS)) {
        const wrap = document.createElement("div");
        wrap.className = "slider-item";
        wrap.innerHTML = `
          <div class="slider-top">
            <label for="mrange_${key}">${bound.label}</label>
            <span class="slider-val" id="mval_${key}">${macroParams[key]}${bound.unit ? " " + bound.unit : ""}</span>
          </div>
          <input type="range" id="mrange_${key}" data-mkey="${key}" min="${bound.min}" max="${bound.max}" step="${bound.step}" value="${macroParams[key]}" />
        `;
        const input = wrap.querySelector("input");
        input.addEventListener("input", (e) => {
          macroParams[key] = Number(e.target.value);
          macroExtraFlags = {};
          const valSpan = document.getElementById(`mval_${key}`);
          if (valSpan) valSpan.textContent = `${macroParams[key]}${bound.unit ? " " + bound.unit : ""}`;
          refreshMacroSimulation();
        });
        el.macroSlidersContainer.appendChild(wrap);
      }
    }

    function syncMacroControls() {
      const meta = KB.HISTORICAL_SCENARIOS[macroScenarioId];
      el.macroScenarioSelect.value = macroScenarioId;
      el.macroScenarioDesc.textContent = meta.summary;
      el.macroScenarioSource.textContent = `Kaynak: ${meta.sourceNote}`;

      for (const [key, bound] of Object.entries(Macro.MACRO_PARAM_BOUNDS)) {
        const inp = document.getElementById(`mrange_${key}`);
        const valSpan = document.getElementById(`mval_${key}`);
        if (inp) inp.value = macroParams[key];
        if (valSpan) valSpan.textContent = `${macroParams[key]}${bound.unit ? " " + bound.unit : ""}`;
      }
    }

    function renderMacroOutputs(result, aiAnalysis) {
      lastMacroResult = result;
      const kpi = result.summaryKPIs;
      const pl = result.plausibility;

      // Plausibility Card
      el.plausibilityCard.className = `panel plausibility-card tone-${pl.tone}`;
      el.plausibilityBadge.textContent = pl.badge;
      el.plausibilityScore.textContent = `${pl.score}/100`;
      el.plausibilityPillars.innerHTML = pl.pillars
        .map(
          (p) => `
          <div class="pillar-box">
            <h3>${p.title}</h3>
            <p>${p.body}</p>
          </div>`
        )
        .join("");

      // 6 KPI Cards
      el.mkpiGrowth.textContent = `${kpi.avgGdpGrowth >= 0 ? "+" : ""}${kpi.avgGdpGrowth.toFixed(1)}`;
      el.mkpiHorizonLabel.textContent = `${result.params.startYear}–${result.params.startYear + result.params.horizonYears}`;
      el.mkpiGdpPc.textContent = `$${kpi.endGdpPerCapita.toLocaleString("tr-TR")}`;
      el.mkpiGdpPcChange.textContent = `Dönem değişimi: ${kpi.gdpPerCapitaChangePct >= 0 ? "+" : ""}${kpi.gdpPerCapitaChangePct}%`;
      el.mkpiInflation.textContent = kpi.endInflation.toFixed(1);
      el.mkpiDebt.textContent = `Kamu Borcu: %${kpi.endDebtToGdp}`;
      el.mkpiPop.textContent = kpi.endPopulationM.toFixed(2);
      el.mkpiUnemp.textContent = `İşsizlik: %${kpi.endUnemployment}`;
      el.mkpiLiteracy.textContent = kpi.endLiteracyPct.toFixed(1);
      el.mkpiHumanCap.textContent = `Beşeri Sermaye: ${kpi.endHumanCapital}/100`;
      el.mkpiStability.textContent = Math.round(kpi.endSocialStability);
      el.mkpiMarketDelta.textContent = `Endeks Etkisi: ${kpi.marketIndexDelta >= 0 ? "+" : ""}${kpi.marketIndexDelta}%`;
      el.mkpiStabDot.className =
        "kpi-dot " + (kpi.endSocialStability >= 70 ? "dot-green" : kpi.endSocialStability >= 50 ? "dot-amber" : "dot-rose");

      // AI Narrative Card (if generated by AI prompt or slider change)
      if (aiAnalysis) {
        el.aiSummaryText.textContent = aiAnalysis.summary;
        el.aiHighlightsList.innerHTML = (aiAnalysis.highlights || []).map((h) => `<li>${h}</li>`).join("");
        el.aiAppliedNotes.innerHTML = (aiAnalysis.appliedNotes || [])
          .map((n) => `<span class="applied-badge">${n}</span>`)
          .join("");
        el.aiSuggestionsBox.innerHTML = (aiAnalysis.suggestions || [])
          .map((s) => {
            const cleanPrompt = s.replace(/^"|"$/g, "");
            return `<button type="button" class="suggest-btn" data-suggest="${cleanPrompt.replace(/"/g, "&quot;")}">${s}</button>`;
          })
          .join("");

        el.aiSuggestionsBox.querySelectorAll(".suggest-btn").forEach((btn) => {
          btn.addEventListener("click", () => {
            el.aiPromptInput.value = btn.dataset.suggest;
            runAiPrompt();
          });
        });
      }

      // Sync Map & Charts & Tables
      mapView.update(result);
      ChartsTables.renderAllCharts(
        {
          econCanvas: el.macroEconCanvas,
          demoCanvas: el.macroDemoCanvas,
          marketCanvas: el.macroMarketCanvas
        },
        result
      );
      ChartsTables.renderPublicTable(
        el.publicDataTableWrap,
        activeTableCat,
        el.tableSearchInput.value,
        result
      );
    }

    function refreshMacroSimulation() {
      const res = Macro.runSimulation(macroScenarioId, macroParams, macroExtraFlags);
      const startY = res.params.startYear;
      const endY = startY + res.params.horizonYears;
      const kpi = res.summaryKPIs;

      const dynamicAnalysis = {
        summary:
          `${res.scenarioMeta.title} (${startY}–${endY}) güncellenen parametrelerle yeniden hesaplandı. ` +
          `Ortalama reel büyüme %${kpi.avgGdpGrowth}, dönem sonu enflasyon %${kpi.endInflation}, nüfus ${kpi.endPopulationM}M ve ` +
          `bilimsel gerçekçilik skoru ${res.plausibility.score}/100 (${res.plausibility.badge}).`,
        highlights: [
          `Kişi başı gelir (PPP): $${kpi.endGdpPerCapita.toLocaleString("tr-TR")} (%${kpi.gdpPerCapitaChangePct >= 0 ? "+" : ""}${kpi.gdpPerCapitaChangePct})`,
          `Okuryazarlık: %${kpi.endLiteracyPct} • Toplumsal İstikrar: ${kpi.endSocialStability}/100 • Kamu Borcu/GSYH: %${kpi.endDebtToGdp}`,
          `Harita ve Grafikler & Tablolar sekmeleri bu parametrelere göre anlık güncellendi.`
        ],
        appliedNotes: [],
        suggestions: [
          "\"Eğer Atatürk 1945 yılına kadar yaşasaydı neler olacağını söyle\"",
          "\"2026 yılında TCMB faizi %25'e düşerse BIST 100, enflasyon ve bankalar ne olur?\""
        ]
      };
      el.aiGeminiExtra.classList.add("hidden");
      renderMacroOutputs(res, dynamicAnalysis);
      updateJsonPreview();
    }

    async function runAiPrompt() {
      const promptText = el.aiPromptInput.value.trim();
      if (!promptText) {
        showToast("Lütfen bir senaryo veya soru yazın.", "warn");
        return;
      }

      const analysis = AIBot.analyzePrompt(promptText, {
        scenarioId: macroScenarioId,
        trafficParams: currentTrafficParams
      });

      if (analysis.targetModule === "trafik") {
        applyTrafficParameters(analysis.trafficPatch, false);
        el.aiSummaryText.textContent = analysis.summary;
        el.aiHighlightsList.innerHTML = analysis.highlights.map((h) => `<li>${h}</li>`).join("");
        el.aiAppliedNotes.innerHTML = analysis.appliedNotes
          .map((n) => `<span class="applied-badge">${n}</span>`)
          .join("");
        el.plausibilityCard.className = `panel plausibility-card tone-${analysis.plausibility.tone}`;
        el.plausibilityBadge.textContent = analysis.plausibility.badge;
        el.plausibilityScore.textContent = `${analysis.plausibility.score}/100`;
        el.plausibilityPillars.innerHTML = analysis.plausibility.pillars
          .map((p) => `<div class="pillar-box"><h3>${p.title}</h3><p>${p.body}</p></div>`)
          .join("");
        el.aiSuggestionsBox.innerHTML = `<button type="button" class="btn btn-primary btn-sm" id="btnGoTrafficNow">🚗 Trafik Modülünü Aç</button>`;
        const goBtn = document.getElementById("btnGoTrafficNow");
        if (goBtn) goBtn.addEventListener("click", () => switchTab("traffic"));
        showToast("Trafik parametreleri güncellendi.", "success");
        return;
      }

      macroScenarioId = analysis.scenarioId;
      macroParams = { ...analysis.params };
      macroExtraFlags = { ...analysis.extraFlags };
      syncMacroControls();
      renderMacroOutputs(analysis.simResult, analysis);
      updateJsonPreview();

      // Optional live Wikipedia reference card
      refreshWikipediaCard(analysis.scenarioId, promptText);

      // Optional live Gemini narrative enrichment
      el.aiGeminiExtra.classList.add("hidden");
      if (AIBot.getApiKey()) {
        el.aiModeTag.textContent = "Canlı Gemini AI + Yerel Motor";
        try {
          const extraText = await AIBot.enrichWithGemini(promptText, analysis);
          if (extraText) {
            el.aiGeminiExtra.textContent = extraText;
            el.aiGeminiExtra.classList.remove("hidden");
          }
        } catch (err) {
          showToast(`Canlı Gemini yanıtı alınamadı (${err.message}); yerel motor kullanıldı.`, "warn");
        }
      } else {
        el.aiModeTag.textContent = "Yerel Bilimsel Motor";
      }
    }

    el.btnRunAi.addEventListener("click", runAiPrompt);
    el.aiPromptInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runAiPrompt();
      }
    });

    el.chipBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        el.aiPromptInput.value = btn.dataset.prompt;
        runAiPrompt();
      });
    });

    el.macroScenarioSelect.addEventListener("change", (e) => {
      macroScenarioId = e.target.value;
      const meta = KB.HISTORICAL_SCENARIOS[macroScenarioId];
      macroParams = { ...meta.defaultParams };
      macroExtraFlags = {};
      el.aiPromptInput.value = meta.defaultPrompt;
      syncMacroControls();
      runAiPrompt();
    });

    el.btnResetMacro.addEventListener("click", () => {
      const meta = KB.HISTORICAL_SCENARIOS[macroScenarioId];
      macroParams = { ...meta.defaultParams };
      macroExtraFlags = {};
      syncMacroControls();
      refreshMacroSimulation();
      showToast("Senaryo parametreleri varsayılana döndü.", "success");
    });

    // Map Controls
    el.layerPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        el.layerPills.forEach((p) => p.classList.toggle("active", p === pill));
        mapView.setLayer(pill.dataset.layer);
      });
    });
    el.btnMapTurkey.addEventListener("click", () => mapView.focusScope("turkey"));
    el.btnMapGlobal.addEventListener("click", () => mapView.focusScope("global"));

    // Tables Controls
    el.tableTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        activeTableCat = tab.dataset.tcat;
        el.tableTabs.forEach((t) => t.classList.toggle("active", t === tab));
        if (lastMacroResult) {
          ChartsTables.renderPublicTable(
            el.publicDataTableWrap,
            activeTableCat,
            el.tableSearchInput.value,
            lastMacroResult
          );
        }
      });
    });
    el.tableSearchInput.addEventListener("input", () => {
      if (lastMacroResult) {
        ChartsTables.renderPublicTable(
          el.publicDataTableWrap,
          activeTableCat,
          el.tableSearchInput.value,
          lastMacroResult
        );
      }
    });

    // ---------------------------------------------------------
    // 5. Gemini API Key Modal (Optional)
    // ---------------------------------------------------------
    function updateGeminiButtonLabel() {
      el.geminiBtnLabel.textContent = AIBot.getApiKey() ? "Canlı AI Bağlı" : "Canlı AI (Opsiyonel)";
    }

    el.btnGeminiModal.addEventListener("click", () => {
      el.geminiKeyInput.value = AIBot.getApiKey();
      el.geminiModal.classList.remove("hidden");
    });
    el.btnCloseGeminiModal.addEventListener("click", () => el.geminiModal.classList.add("hidden"));
    el.btnCancelGeminiModal.addEventListener("click", () => el.geminiModal.classList.add("hidden"));
    el.btnSaveGeminiKey.addEventListener("click", () => {
      AIBot.setApiKey(el.geminiKeyInput.value);
      updateGeminiButtonLabel();
      el.geminiModal.classList.add("hidden");
      showToast(AIBot.getApiKey() ? "Gemini API anahtarı tarayıcıya kaydedildi." : "Gemini API anahtarı temizlendi.", "success");
    });

    // ---------------------------------------------------------
    // 6. Traffic Module Logic (Preserved 100%)
    // ---------------------------------------------------------
    function formatDuration(seconds) {
      const total = Math.floor(seconds);
      const m = String(Math.floor(total / 60)).padStart(2, "0");
      const s = String(total % 60).padStart(2, "0");
      return `${m}:${s}`;
    }

    function paramsMatch(a, b) {
      return Object.keys(b).every((k) => a[k] === b[k]);
    }

    function renderScenarioButtons() {
      el.scenarioList.innerHTML = "";
      for (const sc of Presets.SCENARIOS) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "scenario-btn" + (paramsMatch(currentTrafficParams, sc.parameters) ? " active" : "");
        btn.innerHTML = `
          <div class="scenario-top">
            <span>${sc.name}</span>
            <span class="scenario-badge">${sc.badge}</span>
          </div>
          <p class="scenario-desc">${sc.description}</p>
        `;
        btn.addEventListener("click", () => {
          applyTrafficParameters(sc.parameters, true);
          showToast(`"${sc.name}" senaryosu yüklendi.`, "success");
        });
        el.scenarioList.appendChild(btn);
      }
    }

    function syncTrafficControlsFromParams() {
      el.selectCity.value = currentTrafficParams.city;
      const cityMeta = Presets.CITIES[currentTrafficParams.city] || Presets.CITIES.istanbul;
      const slotMeta = Presets.TIME_SLOTS[currentTrafficParams.timeSlot] || Presets.TIME_SLOTS.aksam;
      el.cityDesc.textContent = cityMeta.description;

      el.timeBtns.forEach((b) => {
        b.classList.toggle("active", b.dataset.timeslot === currentTrafficParams.timeSlot);
      });

      el.rangeAracSayisi.value = currentTrafficParams.aracSayisi;
      el.valAracSayisi.textContent = `${currentTrafficParams.aracSayisi} araç`;
      el.rangeTepkiSuresi.value = currentTrafficParams.tepkiSuresi;
      el.valTepkiSuresi.textContent = `${currentTrafficParams.tepkiSuresi} ms`;
      el.rangeOtonomOran.value = currentTrafficParams.otonomOran;
      el.valOtonomOran.textContent = `%${currentTrafficParams.otonomOran}`;
      el.rangeHizLimiti.value = currentTrafficParams.hizLimiti;
      el.valHizLimiti.textContent = `${currentTrafficParams.hizLimiti} km/s`;
      el.rangeLaneEff.value = currentTrafficParams.laneEff;
      el.valLaneEff.textContent = `%${currentTrafficParams.laneEff}`;
      el.rangeHeadway.value = currentTrafficParams.headway;
      el.valHeadway.textContent = `${currentTrafficParams.headway} dk`;
      el.rangeFare.value = currentTrafficParams.fare;
      el.valFare.textContent = `${currentTrafficParams.fare} TL`;

      el.simSubtitle.textContent = `${cityMeta.name} • ${slotMeta.ambientLabel} • 3 Genel Şerit + 1 Ayrılmış Metrobüs Hattı`;
      renderScenarioButtons();
      updateJsonPreview();
    }

    function getActiveExportPayload() {
      if (activeTab === "traffic") {
        const ts = paramsMatch(currentTrafficParams, Presets.DEFAULT_JSON.parameters)
          ? Presets.DEFAULT_JSON.exportedAt
          : new Date().toISOString();
        return Presets.buildExportPayload(currentTrafficParams, ts, "trafik");
      }
      return Presets.buildExportPayload(macroParams, new Date().toISOString(), "tarih-ekonomi", macroScenarioId);
    }

    function updateJsonPreview() {
      const ts = paramsMatch(currentTrafficParams, Presets.DEFAULT_JSON.parameters)
        ? Presets.DEFAULT_JSON.exportedAt
        : new Date().toISOString();
      const payload = Presets.buildExportPayload(currentTrafficParams, ts, "trafik");
      el.jsonPreviewCode.textContent = JSON.stringify(payload, null, 2);
    }

    function applyTrafficParameters(newParams, resetSim) {
      currentTrafficParams = { ...currentTrafficParams, ...newParams };
      if (resetSim) {
        sim.reset(currentTrafficParams);
        analytics.reset();
      } else {
        sim.syncParameters(currentTrafficParams);
      }
      syncTrafficControlsFromParams();
      const telemetry = sim.getTelemetry();
      const kpis = analytics.update(telemetry, currentTrafficParams, true);
      lastKpis = kpis;
      updateKpiDom(kpis, telemetry, true);
    }

    function setDeltaBadge(node, diff, unit, higherIsBetter, decimals) {
      if (!node || diff === null || typeof diff !== "number") {
        if (node) node.classList.add("hidden");
        return;
      }
      const rounded = Number(diff.toFixed(decimals));
      if (Math.abs(rounded) < (decimals === 0 ? 1 : 0.1)) {
        node.textContent = "0" + (unit ? " " + unit : "");
        node.className = "delta-badge delta-neutral";
        return;
      }
      const sign = rounded > 0 ? "+" : "";
      const isGood = higherIsBetter ? rounded > 0 : rounded < 0;
      node.textContent = `${sign}${rounded.toFixed(decimals)}${unit ? " " + unit : ""}`;
      node.className = `delta-badge ${isGood ? "delta-good" : "delta-bad"}`;
    }

    function updateKpiDom(kpis, telemetry, forceInsights) {
      el.kpiAvgSpeed.textContent = kpis.avgSpeed.toFixed(1);
      el.kpiCongestion.textContent = Math.round(kpis.congestion);
      el.kpiThroughput.textContent = Math.round(kpis.throughput);
      el.kpiTransitShare.textContent = Math.round(kpis.transitShare);
      el.kpiTravelTime.textContent = kpis.travelTime10km.toFixed(1);
      el.kpiCo2.textContent = Math.round(kpis.co2PerKm);
      el.kpiSafetyScore.textContent = Math.round(kpis.safetyScore);

      el.dotAvgSpeed.className =
        "kpi-dot " + (kpis.avgSpeed >= currentTrafficParams.hizLimiti * 0.65 ? "dot-green" : kpis.avgSpeed >= 30 ? "dot-amber" : "dot-rose");
      el.dotCongestion.className =
        "kpi-dot " + (kpis.congestion < 30 ? "dot-green" : kpis.congestion < 58 ? "dot-amber" : "dot-rose");
      el.dotTravelTime.className =
        "kpi-dot " + (kpis.travelTime10km < 13 ? "dot-green" : kpis.travelTime10km < 20 ? "dot-amber" : "dot-rose");
      el.dotSafety.className =
        "kpi-dot " + (kpis.safetyScore >= 75 ? "dot-green" : kpis.safetyScore >= 55 ? "dot-amber" : "dot-rose");

      const deltas = analytics.computeDeltas(kpis);
      if (deltas) {
        setDeltaBadge(el.deltaAvgSpeed, deltas.avgSpeed, "km/s", true, 1);
        setDeltaBadge(el.deltaCongestion, deltas.congestion, "%", false, 0);
        setDeltaBadge(el.deltaThroughput, deltas.throughput, "", true, 0);
        setDeltaBadge(el.deltaTransitShare, deltas.transitShare, "%", true, 0);
        setDeltaBadge(el.deltaTravelTime, deltas.travelTime10km, "dk", false, 1);
        setDeltaBadge(el.deltaCo2, deltas.co2PerKm, "g", false, 0);
      } else {
        [el.deltaAvgSpeed, el.deltaCongestion, el.deltaThroughput, el.deltaTransitShare, el.deltaTravelTime, el.deltaCo2].forEach(
          (b) => b.classList.add("hidden")
        );
      }

      el.overlaySimTime.textContent = `Süre: ${formatDuration(telemetry.simTime)}`;
      el.overlayBusInfo.textContent = `Metrobüs: ${telemetry.busCount} araç • Durakta Bekleyen: ${Math.round(telemetry.waitingPassengers)}`;
      el.overlayBrakeWaves.textContent = `Fren Dalgası: ${telemetry.brakingCount} araç`;

      const insightKey = JSON.stringify(currentTrafficParams) + "|" + Math.round(kpis.congestion / 6) + "|" + Math.round(kpis.safetyScore / 6);
      if (forceInsights || insightKey !== lastInsightsKey) {
        lastInsightsKey = insightKey;
        const insights = analytics.generateInsights(currentTrafficParams, kpis);
        el.insightsList.innerHTML = insights
          .map(
            (item) => `
          <div class="insight-card insight-${item.tone}">
            <h3 class="insight-title">${item.title}</h3>
            <p class="insight-body">${item.body}</p>
          </div>`
          )
          .join("");
      }
    }

    function resizeCanvasToParent(canvas) {
      if (!canvas || !canvas.parentElement) return null;
      const rect = canvas.parentElement.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return null;
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      return { width: w, height: h, dpr };
    }

    function drawRoundedRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    }

    function renderSimulationCanvas() {
      const dims = resizeCanvasToParent(el.simCanvas);
      if (!dims) return;
      const { width, height, dpr } = dims;
      const ctx = el.simCanvas.getContext("2d");
      ctx.save();
      ctx.scale(dpr, dpr);

      const slotMeta = Presets.TIME_SLOTS[currentTrafficParams.timeSlot] || Presets.TIME_SLOTS.aksam;
      const padX = 18;
      const roadW = width - padX * 2;
      const roadTop = 56;
      const generalLaneH = 36;
      const generalHeight = generalLaneH * 3;
      const medianH = 14;
      const busLaneH = 44;
      const roadBottom = roadTop + generalHeight + medianH + busLaneH;

      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, slotMeta.skyTop);
      skyGrad.addColorStop(0.25, slotMeta.skyBottom);
      skyGrad.addColorStop(1, "#0f172a");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = slotMeta.asphalt;
      ctx.fillRect(padX, roadTop, roadW, generalHeight);

      ctx.fillStyle = "#162033";
      ctx.fillRect(padX, roadTop + generalHeight, roadW, medianH);
      ctx.fillStyle = "rgba(52, 211, 153, 0.35)";
      ctx.fillRect(padX, roadTop + generalHeight + 5, roadW, 4);

      const busTop = roadTop + generalHeight + medianH;
      ctx.fillStyle = "#12212b";
      ctx.fillRect(padX, busTop, roadW, busLaneH);

      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, roadTop);
      ctx.lineTo(padX + roadW, roadTop);
      ctx.moveTo(padX, roadBottom);
      ctx.lineTo(padX + roadW, roadBottom);
      ctx.stroke();

      ctx.strokeStyle = "rgba(226, 232, 240, 0.25)";
      ctx.setLineDash([16, 14]);
      ctx.lineWidth = 1.4;
      for (let l = 1; l < 3; l++) {
        const y = roadTop + l * generalLaneH;
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(padX + roadW, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(203, 213, 225, 0.7)";
      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      for (let m = 0; m <= 1000; m += 250) {
        const px = padX + (m / sim.corridorLength) * roadW;
        ctx.fillText(`${m}m`, px, roadBottom + 16);
      }

      ctx.fillStyle = "rgba(52, 211, 153, 0.65)";
      ctx.font = '600 10px "Inter", sans-serif';
      ctx.textAlign = "left";
      ctx.fillText("METROBÜS / BRT ÖZEL ŞERİDİ", padX + 8, busTop + 13);

      if (currentTrafficParams.laneEff < 88) {
        const bx1 = padX + (460 / sim.corridorLength) * roadW;
        const bx2 = padX + (620 / sim.corridorLength) * roadW;
        const bw = bx2 - bx1;
        const by = roadTop + 2 * generalLaneH + 2;
        const bh = generalLaneH - 4;
        ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
        ctx.fillRect(bx1, by, bw, bh);
        ctx.fillStyle = "#fbbf24";
        ctx.font = '600 10px "Inter", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(`DARBOĞAZ (%${currentTrafficParams.laneEff} Verim)`, bx1 + bw / 2, roadTop - 5);
      }

      for (const st of sim.stations) {
        const sx = padX + (st.x / sim.corridorLength) * roadW;
        const bayW = 60;
        const bayY = roadBottom + 22;
        ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
        ctx.strokeStyle = "rgba(52, 211, 153, 0.6)";
        drawRoundedRect(ctx, sx - bayW / 2, bayY, bayW, 22, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#a7f3d0";
        ctx.font = '600 10px "Inter", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(`${st.name} (${Math.round(st.waiting)})`, sx, bayY + 14);
      }

      for (const v of sim.vehicles) {
        const px = padX + (v.x / sim.corridorLength) * roadW;
        const py = roadTop + v.lane * generalLaneH + generalLaneH / 2;
        const carLen = Math.max(13, (v.length / sim.corridorLength) * roadW * 3.1);
        const carH = 14;

        if (v.isAutonomous) {
          const coneGrad = ctx.createLinearGradient(px + carLen / 2, py, px + carLen / 2 + 26, py);
          coneGrad.addColorStop(0, "rgba(56, 189, 248, 0.35)");
          coneGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(px + carLen / 2, py - 3);
          ctx.lineTo(px + carLen / 2 + 26, py - 9);
          ctx.lineTo(px + carLen / 2 + 26, py + 9);
          ctx.lineTo(px + carLen / 2, py + 3);
          ctx.closePath();
          ctx.fill();
        }

        ctx.fillStyle = v.isAutonomous ? "#38bdf8" : v.color;
        drawRoundedRect(ctx, px - carLen / 2, py - carH / 2, carLen, carH, 4);
        ctx.fill();

        if (v.braking) {
          ctx.fillStyle = v.hardBraking ? "#ef4444" : "#f87171";
          ctx.fillRect(px - carLen / 2 - 1.5, py - 5, 2.5, 4);
          ctx.fillRect(px - carLen / 2 - 1.5, py + 1, 2.5, 4);
        }
      }

      for (const bus of sim.buses) {
        const bx = padX + (bus.x / sim.corridorLength) * roadW;
        const by = busTop + busLaneH / 2 + 3;
        drawRoundedRect(ctx, bx - 18, by - 9, 36, 18, 4);
        ctx.fillStyle = "#34d399";
        ctx.fill();
        ctx.fillStyle = "#064e3b";
        ctx.fillRect(bx - 14, by - 6, 25, 12);
        ctx.fillStyle = "#ecfdf5";
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText("BRT", bx - 1, by + 3);
      }

      ctx.restore();
    }

    function renderChartCanvas() {
      const dims = resizeCanvasToParent(el.chartCanvas);
      if (!dims) return;
      const { width, height, dpr } = dims;
      const ctx = el.chartCanvas.getContext("2d");
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      const gridColor = isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(15, 23, 42, 0.08)";
      const blueColor = isDark ? "#38bdf8" : "#1a73e8";
      const amberColor = isDark ? "#fbbf24" : "#d97706";

      const pad = { top: 14, right: 36, bottom: 24, left: 36 };
      const plotW = Math.max(40, width - pad.left - pad.right);
      const plotH = Math.max(40, height - pad.top - pad.bottom);

      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.font = '500 10px "JetBrains Mono", monospace';
      for (let i = 0; i <= 4; i++) {
        const y = pad.top + (plotH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();

        ctx.fillStyle = blueColor;
        ctx.textAlign = "right";
        ctx.fillText(String(Math.round(120 - i * 30)), pad.left - 6, y + 3);

        ctx.fillStyle = amberColor;
        ctx.textAlign = "left";
        ctx.fillText(`${Math.round(100 - i * 25)}%`, pad.left + plotW + 6, y + 3);
      }

      const speedHist = analytics.speedHistory;
      const congHist = analytics.congestionHistory;
      if (speedHist.length >= 2) {
        const stepX = plotW / 59;
        const startX = pad.left + (60 - speedHist.length) * stepX;

        const drawSeries = (vals, maxS, col) => {
          ctx.beginPath();
          vals.forEach((val, idx) => {
            const x = startX + idx * stepX;
            const y = pad.top + plotH - (Math.max(0, Math.min(maxS, val)) / maxS) * plotH;
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        };

        drawSeries(congHist, 100, amberColor);
        drawSeries(speedHist, 120, blueColor);
      }
      ctx.restore();
    }

    function togglePlayPause() {
      isPlaying = !isPlaying;
      el.playPauseIcon.textContent = isPlaying ? "⏸" : "▶";
      el.playPauseText.textContent = isPlaying ? "Duraklat" : "Oynat";
    }

    el.btnPlayPause.addEventListener("click", togglePlayPause);
    el.btnReset.addEventListener("click", () => {
      applyTrafficParameters(currentTrafficParams, true);
      showToast("Trafik simülasyonu sıfırlandı.", "success");
    });

    el.speedBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        simSpeed = Number(btn.dataset.speed) || 1;
        el.speedBtns.forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    el.btnBaseline.addEventListener("click", () => {
      if (analytics.baseline) {
        analytics.clearBaseline();
        el.baselineBtnText.textContent = "Baz Kaydet";
        el.baselineBadge.classList.add("hidden");
        showToast("Baz karşılaştırması temizlendi.");
      } else if (lastKpis) {
        const snap = analytics.saveBaseline(lastKpis, currentTrafficParams);
        el.baselineBtnText.textContent = "Bazı Temizle";
        el.baselineBadge.textContent = `Baz: ${snap.savedAt}`;
        el.baselineBadge.classList.remove("hidden");
        showToast("Mevcut KPI değerleri baz olarak kaydedildi.", "success");
      }
      if (lastKpis) updateKpiDom(lastKpis, sim.getTelemetry(), false);
    });

    el.selectCity.addEventListener("change", (e) => {
      applyTrafficParameters({ city: e.target.value }, false);
      refreshTrafficWeather();
    });
    el.timeBtns.forEach((btn) => {
      btn.addEventListener("click", () => applyTrafficParameters({ timeSlot: btn.dataset.timeslot }, false));
    });

    const sliderMap = [
      ["rangeAracSayisi", "aracSayisi"],
      ["rangeTepkiSuresi", "tepkiSuresi"],
      ["rangeOtonomOran", "otonomOran"],
      ["rangeHizLimiti", "hizLimiti"],
      ["rangeLaneEff", "laneEff"],
      ["rangeHeadway", "headway"],
      ["rangeFare", "fare"]
    ];
    for (const [domKey, paramKey] of sliderMap) {
      el[domKey].addEventListener("input", (e) => applyTrafficParameters({ [paramKey]: Number(e.target.value) }, false));
    }

    el.jsonPreviewToggle.addEventListener("click", () => {
      const isHidden = el.jsonPreviewBody.classList.toggle("hidden");
      el.jsonPreviewToggle.setAttribute("aria-expanded", String(!isHidden));
      el.jsonToggleArrow.textContent = isHidden ? "▾ Göster" : "▴ Gizle";
    });

    // ---------------------------------------------------------
    // 7. Global JSON Export / Copy / Import
    // ---------------------------------------------------------
    el.btnExportJson.addEventListener("click", () => {
      const payload = getActiveExportPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        payload.activeModule === "trafik"
          ? `simlab-trafik-${currentTrafficParams.city}-${currentTrafficParams.timeSlot}.json`
          : `simlab-${macroScenarioId}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("Senaryo JSON dosyası indirildi.", "success");
    });

    el.btnCopyJson.addEventListener("click", async () => {
      const text = JSON.stringify(getActiveExportPayload(), null, 2);
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        }
        showToast("JSON panoya kopyalandı.", "success");
      } catch (_err) {
        showToast("Panoya kopyalanamadı.", "warn");
      }
    });

    function openImportModal() {
      el.importFeedback.classList.add("hidden");
      el.importFileName.textContent = "Dosya seçilmedi";
      el.importTextarea.value = JSON.stringify(getActiveExportPayload(), null, 2);
      el.importModal.classList.remove("hidden");
    }

    function closeImportModal() {
      el.importModal.classList.add("hidden");
    }

    el.btnImportJson.addEventListener("click", openImportModal);
    el.btnCloseModal.addEventListener("click", closeImportModal);
    el.btnCancelModal.addEventListener("click", closeImportModal);
    el.importModal.addEventListener("click", (e) => {
      if (e.target === el.importModal) closeImportModal();
    });

    el.importFileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      el.importFileName.textContent = file.name;
      const reader = new FileReader();
      reader.onload = () => {
        el.importTextarea.value = String(reader.result || "");
      };
      reader.readAsText(file, "utf-8");
    });

    el.btnApplyImport.addEventListener("click", () => {
      const rawText = el.importTextarea.value.trim();
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch (err) {
        el.importFeedback.className = "import-feedback error";
        el.importFeedback.textContent = `JSON sözdizimi hatası: ${err.message}`;
        el.importFeedback.classList.remove("hidden");
        return;
      }

      const result = Presets.validateAndNormalizePayload(parsed);
      if (!result.ok) {
        el.importFeedback.className = "import-feedback error";
        el.importFeedback.textContent = result.error;
        el.importFeedback.classList.remove("hidden");
        return;
      }

      closeImportModal();
      if (result.payload.activeModule === "tarih-ekonomi") {
        macroScenarioId = result.payload.scenarioId || macroScenarioId;
        macroParams = { ...result.payload.parameters };
        macroExtraFlags = {};
        syncMacroControls();
        refreshMacroSimulation();
        switchTab("ai");
        showToast("Tarih & Ekonomi JSON senaryosu yüklendi.", "success");
      } else {
        applyTrafficParameters(result.payload.parameters, true);
        switchTab("traffic");
        showToast("Trafik JSON senaryosu başarıyla uygulandı.", "success");
      }
    });

    // Animation Loop (for Traffic tab)
    function frame(ts) {
      if (lastFrameTs === null) lastFrameTs = ts;
      const elapsedSec = Math.min(0.05, Math.max(0.005, (ts - lastFrameTs) / 1000));
      lastFrameTs = ts;

      if (isPlaying && activeTab === "traffic") {
        const telemetry = sim.step(elapsedSec * simSpeed * 1.4);
        lastKpis = analytics.update(telemetry, currentTrafficParams, false);

        if (ts - lastDomUpdate > 240) {
          lastDomUpdate = ts;
          updateKpiDom(lastKpis, telemetry, false);
        }
        renderSimulationCanvas();
        renderChartCanvas();
      }
      global.requestAnimationFrame(frame);
    }

    // ---------------------------------------------------------
    // 8. Live Public Data Feeds (FX, World Bank, Markets, Weather, Wikipedia)
    // ---------------------------------------------------------
    async function refreshWikipediaCard(scenarioId, promptText) {
      if (!LiveData || !el.wikiTitle) return;
      const topic = LiveData.pickWikipediaTopic(scenarioId, promptText);
      if (topic === lastWikiTopic) return;
      lastWikiTopic = topic;

      el.wikiTitle.textContent = topic.replace(/_/g, " ");
      el.wikiDesc.textContent = "Wikipedia'dan yükleniyor...";
      el.wikiLink.classList.add("hidden");

      const info = await LiveData.fetchWikipediaSummary(topic);
      if (info && info.ok) {
        el.wikiTitle.textContent = info.title;
        el.wikiDesc.textContent = info.description ? `Wikipedia • ${info.description}` : "Wikipedia Canlı Kaynak";
        el.wikiExtract.textContent = info.extract;
        el.wikiLink.href = info.pageUrl;
        el.wikiLink.classList.remove("hidden");
      } else {
        el.wikiDesc.textContent = "Çevrimdışı / yerel özet";
        el.wikiExtract.textContent =
          "Anlık Wikipedia bağlantısı şu an kurulamadı; simülasyon dahili kamuya açık tarihsel ve akademik referans verileriyle çalışmaya devam ediyor.";
      }
    }

    async function refreshAllLiveFeeds(showNotice) {
      if (!LiveData) return;
      el.liveStatusText.textContent = "Canlı veriler güncelleniyor...";
      const bundle = await LiveData.loadAllLiveData();

      const quotes = bundle.marketSnapshot && bundle.marketSnapshot.ok ? bundle.marketSnapshot.quotes : {};
      const usdTry = bundle.fx && bundle.fx.ok && bundle.fx.usdTry ? bundle.fx.usdTry : quotes.usdtry ? quotes.usdtry.price : null;
      const eurTry = bundle.fx && bundle.fx.ok && bundle.fx.eurTry ? bundle.fx.eurTry : quotes.eurtry ? quotes.eurtry.price : null;

      el.tickUsdTry.textContent = usdTry ? `${Number(usdTry).toFixed(2)} ₺` : "--";
      el.tickEurTry.textContent = eurTry ? `${Number(eurTry).toFixed(2)} ₺` : "--";
      el.tickBist.textContent = quotes.bist100 ? Math.round(quotes.bist100.price).toLocaleString("tr-TR") : "--";
      el.tickSp500.textContent = quotes.sp500 ? Math.round(quotes.sp500.price).toLocaleString("tr-TR") : "--";
      el.tickGold.textContent = quotes.gold ? `$${Math.round(quotes.gold.price).toLocaleString("tr-TR")}` : "--";
      el.tickBrent.textContent = quotes.brent ? `$${Number(quotes.brent.price).toFixed(1)}` : "--";

      const anyLive = (bundle.fx && bundle.fx.ok) || (bundle.worldBank && bundle.worldBank.ok) || (bundle.marketSnapshot && bundle.marketSnapshot.ok);
      if (anyLive) {
        el.liveStatusDot.classList.add("online");
        el.liveStatusText.textContent = `Canlı Veri Aktif (${bundle.loadedAt})`;
      } else {
        el.liveStatusDot.classList.remove("online");
        el.liveStatusText.textContent = "Yerel Referans Modu";
      }

      if (lastMacroResult) {
        const refreshed = Macro.runSimulation(macroScenarioId, macroParams, macroExtraFlags);
        renderMacroOutputs(refreshed, null);
      }
      if (showNotice) {
        showToast("Canlı döviz, Dünya Bankası ve piyasa verileri yenilendi.", "success");
      }
    }

    async function refreshTrafficWeather() {
      if (!LiveData || !el.trafficLiveSummary) return;
      const cityId = currentTrafficParams.city || "istanbul";
      const w = await LiveData.fetchCityWeather(cityId);
      latestCityWeather = w;

      if (w.ok) {
        el.trafficLiveSummary.textContent =
          `${w.cityName} (${w.localTime}): ${w.tempC}°C • ${w.weatherLabel} • Rüzgâr ${w.windKmh} km/s → Önerilen Şerit Verimi %${w.suggestedLaneEff}, Tepki ${w.suggestedTepkiSuresi} ms`;
      } else {
        el.trafficLiveSummary.textContent = `${w.cityName} yerel saat ${w.localTime} (Hava durumu çevrimdışı)`;
      }

      const ttKey = LiveData.getTomTomKey();
      if (ttKey) {
        const flow = await LiveData.fetchTomTomFlow(cityId, ttKey);
        if (flow.ok) {
          el.tomtomFlowBadge.textContent = `TomTom Canlı Yol Hızı: ${flow.currentSpeed} km/s (Serbest: ${flow.freeFlowSpeed} km/s)`;
          el.tomtomFlowBadge.classList.remove("hidden");
        } else {
          el.tomtomFlowBadge.classList.add("hidden");
        }
      } else {
        el.tomtomFlowBadge.classList.add("hidden");
      }
    }

    el.btnRefreshLiveData.addEventListener("click", () => refreshAllLiveFeeds(true));

    el.btnApplyLiveWeather.addEventListener("click", () => {
      if (!latestCityWeather) {
        refreshTrafficWeather();
        return;
      }
      const patch = { timeSlot: latestCityWeather.suggestedTimeSlot };
      if (latestCityWeather.ok) {
        patch.laneEff = latestCityWeather.suggestedLaneEff;
        patch.tepkiSuresi = latestCityWeather.suggestedTepkiSuresi;
      }
      applyTrafficParameters(patch, false);
      showToast(`${latestCityWeather.cityName} anlık saat ve hava koşulları trafiğe uygulandı.`, "success");
    });

    el.btnTomTomModal.addEventListener("click", () => {
      if (LiveData) el.tomtomKeyInput.value = LiveData.getTomTomKey();
      el.tomtomModal.classList.remove("hidden");
    });
    el.btnCloseTomTomModal.addEventListener("click", () => el.tomtomModal.classList.add("hidden"));
    el.btnCancelTomTomModal.addEventListener("click", () => el.tomtomModal.classList.add("hidden"));
    el.btnSaveTomTomKey.addEventListener("click", async () => {
      if (LiveData) LiveData.setTomTomKey(el.tomtomKeyInput.value);
      el.tomtomModal.classList.add("hidden");
      await refreshTrafficWeather();
      showToast(LiveData && LiveData.getTomTomKey() ? "TomTom API anahtarı kaydedildi." : "TomTom API anahtarı temizlendi.", "success");
    });

    // ---------------------------------------------------------
    // 9. Boot Sequence
    // ---------------------------------------------------------
    updateGeminiButtonLabel();
    populateMacroScenarios();
    buildMacroSliders();
    syncMacroControls();
    runAiPrompt();

    syncTrafficControlsFromParams();
    const initialTelemetry = sim.getTelemetry();
    lastKpis = analytics.update(initialTelemetry, currentTrafficParams, true);
    updateKpiDom(lastKpis, initialTelemetry, true);
    refreshAllLiveFeeds(false);
    refreshTrafficWeather();
    global.requestAnimationFrame(frame);
  });
})(typeof window !== "undefined" ? window : globalThis);
