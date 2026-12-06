(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});

  document.addEventListener("DOMContentLoaded", () => {
    const Presets = SimLab.Presets;
    const sim = new SimLab.TrafficSimulation(Presets.DEFAULT_JSON.parameters);
    const analytics = new SimLab.AnalyticsEngine();

    let currentParams = { ...Presets.DEFAULT_JSON.parameters };
    let isPlaying = true;
    let simSpeed = 1;
    let lastFrameTs = null;
    let lastDomUpdate = 0;
    let lastInsightsKey = "";
    let lastKpis = null;

    // DOM Elements
    const el = {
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

      importModal: document.getElementById("importModal"),
      btnCloseModal: document.getElementById("btnCloseModal"),
      btnCancelModal: document.getElementById("btnCancelModal"),
      btnApplyImport: document.getElementById("btnApplyImport"),
      importFileInput: document.getElementById("importFileInput"),
      importFileName: document.getElementById("importFileName"),
      importTextarea: document.getElementById("importTextarea"),
      importFeedback: document.getElementById("importFeedback"),

      toastContainer: document.getElementById("toastContainer")
    };

    function showToast(message, type) {
      const toast = document.createElement("div");
      toast.className = `toast ${type ? "toast-" + type : ""}`;
      toast.textContent = message;
      el.toastContainer.appendChild(toast);
      setTimeout(() => {
        toast.remove();
      }, 3200);
    }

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
        btn.className = "scenario-btn" + (paramsMatch(currentParams, sc.parameters) ? " active" : "");
        btn.innerHTML = `
          <div class="scenario-top">
            <span>${sc.name}</span>
            <span class="scenario-badge">${sc.badge}</span>
          </div>
          <p class="scenario-desc">${sc.description}</p>
        `;
        btn.addEventListener("click", () => {
          applyParameters(sc.parameters, true);
          showToast(`"${sc.name}" senaryosu yüklendi.`, "success");
        });
        el.scenarioList.appendChild(btn);
      }
    }

    function syncControlsFromParams() {
      el.selectCity.value = currentParams.city;
      const cityMeta = Presets.CITIES[currentParams.city] || Presets.CITIES.istanbul;
      const slotMeta = Presets.TIME_SLOTS[currentParams.timeSlot] || Presets.TIME_SLOTS.aksam;
      el.cityDesc.textContent = cityMeta.description;

      el.timeBtns.forEach((b) => {
        b.classList.toggle("active", b.dataset.timeslot === currentParams.timeSlot);
      });

      el.rangeAracSayisi.value = currentParams.aracSayisi;
      el.valAracSayisi.textContent = `${currentParams.aracSayisi} araç`;

      el.rangeTepkiSuresi.value = currentParams.tepkiSuresi;
      el.valTepkiSuresi.textContent = `${currentParams.tepkiSuresi} ms`;

      el.rangeOtonomOran.value = currentParams.otonomOran;
      el.valOtonomOran.textContent = `%${currentParams.otonomOran}`;

      el.rangeHizLimiti.value = currentParams.hizLimiti;
      el.valHizLimiti.textContent = `${currentParams.hizLimiti} km/s`;

      el.rangeLaneEff.value = currentParams.laneEff;
      el.valLaneEff.textContent = `%${currentParams.laneEff}`;

      el.rangeHeadway.value = currentParams.headway;
      el.valHeadway.textContent = `${currentParams.headway} dk`;

      el.rangeFare.value = currentParams.fare;
      el.valFare.textContent = `${currentParams.fare} TL`;

      el.simSubtitle.textContent = `${cityMeta.name} • ${slotMeta.ambientLabel} • 3 Genel Şerit + 1 Ayrılmış Metrobüs Hattı`;

      renderScenarioButtons();
      updateJsonPreview();
    }

    function updateJsonPreview() {
      const timestamp = paramsMatch(currentParams, Presets.DEFAULT_JSON.parameters)
        ? Presets.DEFAULT_JSON.exportedAt
        : new Date().toISOString();
      const payload = Presets.buildExportPayload(currentParams, timestamp);
      el.jsonPreviewCode.textContent = JSON.stringify(payload, null, 2);
    }

    function applyParameters(newParams, resetSim) {
      currentParams = { ...currentParams, ...newParams };
      if (resetSim) {
        sim.reset(currentParams);
        analytics.reset();
      } else {
        sim.syncParameters(currentParams);
      }
      syncControlsFromParams();
      const telemetry = sim.getTelemetry();
      const kpis = analytics.update(telemetry, currentParams, true);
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

      // Status dots
      el.dotAvgSpeed.className =
        "kpi-dot " + (kpis.avgSpeed >= currentParams.hizLimiti * 0.65 ? "dot-emerald" : kpis.avgSpeed >= 30 ? "dot-amber" : "dot-rose");
      el.dotCongestion.className =
        "kpi-dot " + (kpis.congestion < 30 ? "dot-emerald" : kpis.congestion < 58 ? "dot-amber" : "dot-rose");
      el.dotTravelTime.className =
        "kpi-dot " + (kpis.travelTime10km < 13 ? "dot-emerald" : kpis.travelTime10km < 20 ? "dot-amber" : "dot-rose");
      el.dotSafety.className =
        "kpi-dot " + (kpis.safetyScore >= 75 ? "dot-emerald" : kpis.safetyScore >= 55 ? "dot-amber" : "dot-rose");

      // Baseline deltas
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

      // Overlays
      el.overlaySimTime.textContent = `Süre: ${formatDuration(telemetry.simTime)}`;
      el.overlayBusInfo.textContent = `Metrobüs: ${telemetry.busCount} araç • Durakta Bekleyen: ${Math.round(telemetry.waitingPassengers)}`;
      el.overlayBrakeWaves.textContent = `Fren Dalgası: ${telemetry.brakingCount} araç`;

      // Insights refresh when parameters or bucketed KPIs change
      const insightKey = JSON.stringify(currentParams) + "|" + Math.round(kpis.congestion / 6) + "|" + Math.round(kpis.safetyScore / 6);
      if (forceInsights || insightKey !== lastInsightsKey) {
        lastInsightsKey = insightKey;
        const insights = analytics.generateInsights(currentParams, kpis);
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

    // High-DPI Canvas Resize Helper
    function resizeCanvasToParent(canvas) {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(120, Math.floor(rect.height));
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
      const canvas = el.simCanvas;
      const { width, height, dpr } = resizeCanvasToParent(canvas);
      const ctx = canvas.getContext("2d");
      ctx.save();
      ctx.scale(dpr, dpr);

      const slotMeta = Presets.TIME_SLOTS[currentParams.timeSlot] || Presets.TIME_SLOTS.aksam;
      const padX = 18;
      const roadW = width - padX * 2;
      const skyH = 44;
      const roadTop = skyH;
      const generalLaneH = 38;
      const generalHeight = generalLaneH * 3;
      const medianH = 14;
      const busLaneH = 46;
      const roadBottom = roadTop + generalHeight + medianH + busLaneH;

      // Sky / ambient top bar
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, slotMeta.skyTop);
      skyGrad.addColorStop(0.25, slotMeta.skyBottom);
      skyGrad.addColorStop(1, "#090d16");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Road surface
      ctx.fillStyle = slotMeta.asphalt;
      ctx.fillRect(padX, roadTop, roadW, generalHeight);

      // Median barrier
      ctx.fillStyle = "#162033";
      ctx.fillRect(padX, roadTop + generalHeight, roadW, medianH);
      ctx.fillStyle = "rgba(52, 211, 153, 0.35)";
      ctx.fillRect(padX, roadTop + generalHeight + 5, roadW, 4);

      // Dedicated BRT / Metrobüs lane
      const busTop = roadTop + generalHeight + medianH;
      ctx.fillStyle = "#12212b";
      ctx.fillRect(padX, busTop, roadW, busLaneH);
      ctx.fillStyle = "rgba(52, 211, 153, 0.08)";
      ctx.fillRect(padX, busTop, roadW, busLaneH);

      // Road outer borders
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, roadTop);
      ctx.lineTo(padX + roadW, roadTop);
      ctx.moveTo(padX, roadBottom);
      ctx.lineTo(padX + roadW, roadBottom);
      ctx.stroke();

      // Dashed lane dividers (lanes 0-1 and 1-2)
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

      // Distance scale ticks along bottom
      ctx.fillStyle = "rgba(148, 163, 184, 0.65)";
      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      for (let m = 0; m <= 1000; m += 250) {
        const px = padX + (m / sim.corridorLength) * roadW;
        ctx.fillText(`${m}m`, px, roadBottom + 16);
        ctx.fillRect(px - 0.5, roadBottom, 1, 5);
      }

      // BRT lane label
      ctx.fillStyle = "rgba(52, 211, 153, 0.55)";
      ctx.font = '600 10px "Inter", sans-serif';
      ctx.textAlign = "left";
      ctx.fillText("METROBÜS / BRT ÖZEL ŞERİDİ", padX + 8, busTop + 13);

      // Bottleneck hazard zone if laneEff < 88
      if (currentParams.laneEff < 88) {
        const bx1 = padX + (460 / sim.corridorLength) * roadW;
        const bx2 = padX + (620 / sim.corridorLength) * roadW;
        const bw = bx2 - bx1;
        const by = roadTop + 2 * generalLaneH + 2;
        const bh = generalLaneH - 4;

        ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
        ctx.fillRect(bx1, by, bw, bh);

        ctx.save();
        ctx.beginPath();
        ctx.rect(bx1, by, bw, bh);
        ctx.clip();
        ctx.strokeStyle = "rgba(245, 158, 11, 0.5)";
        ctx.lineWidth = 3;
        for (let sx = bx1 - bh; sx < bx2 + bh; sx += 14) {
          ctx.beginPath();
          ctx.moveTo(sx, by + bh);
          ctx.lineTo(sx + bh, by);
          ctx.stroke();
        }
        ctx.restore();

        ctx.fillStyle = "#fbbf24";
        ctx.font = '600 10px "Inter", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(`DARBOĞAZ (%${currentParams.laneEff} Verim)`, bx1 + bw / 2, roadTop - 6);
      }

      // Transit stations on BRT lane
      for (const st of sim.stations) {
        const sx = padX + (st.x / sim.corridorLength) * roadW;
        const bayW = 54;
        const bayY = roadBottom + 22;

        ctx.fillStyle = "rgba(16, 185, 129, 0.16)";
        ctx.strokeStyle = "rgba(52, 211, 153, 0.5)";
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, sx - bayW / 2, bayY, bayW, 24, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#6ee7b7";
        ctx.font = '600 10px "Inter", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(`${st.name} (${Math.round(st.waiting)})`, sx, bayY + 15);

        // Station stop line on BRT lane
        ctx.fillStyle = "rgba(52, 211, 153, 0.55)";
        ctx.fillRect(sx - 1, busTop + 4, 2, busLaneH - 8);
      }

      // Draw private vehicles
      for (const v of sim.vehicles) {
        const px = padX + (v.x / sim.corridorLength) * roadW;
        const py = roadTop + v.lane * generalLaneH + generalLaneH / 2;
        const carLen = Math.max(13, (v.length / sim.corridorLength) * roadW * 3.1);
        const carH = 14;

        // Autonomous sensor cone
        if (v.isAutonomous) {
          const coneGrad = ctx.createLinearGradient(px + carLen / 2, py, px + carLen / 2 + 28, py);
          coneGrad.addColorStop(0, "rgba(34, 211, 238, 0.34)");
          coneGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(px + carLen / 2, py - 3);
          ctx.lineTo(px + carLen / 2 + 28, py - 10);
          ctx.lineTo(px + carLen / 2 + 28, py + 10);
          ctx.lineTo(px + carLen / 2, py + 3);
          ctx.closePath();
          ctx.fill();
        }

        // Headlights in evening / night
        if (slotMeta.headlightAlpha > 0.1) {
          const hlGrad = ctx.createLinearGradient(px + carLen / 2, py, px + carLen / 2 + 24, py);
          hlGrad.addColorStop(0, `rgba(254, 249, 195, ${slotMeta.headlightAlpha * 0.65})`);
          hlGrad.addColorStop(1, "rgba(254, 249, 195, 0)");
          ctx.fillStyle = hlGrad;
          ctx.beginPath();
          ctx.moveTo(px + carLen / 2, py - 4);
          ctx.lineTo(px + carLen / 2 + 24, py - 9);
          ctx.lineTo(px + carLen / 2 + 24, py + 9);
          ctx.lineTo(px + carLen / 2, py + 4);
          ctx.closePath();
          ctx.fill();
        }

        // Car body
        ctx.fillStyle = v.isAutonomous ? "#22d3ee" : v.color;
        drawRoundedRect(ctx, px - carLen / 2, py - carH / 2, carLen, carH, 4);
        ctx.fill();

        // Windshield detail
        ctx.fillStyle = v.isAutonomous ? "#083344" : "#0f172a";
        drawRoundedRect(ctx, px - 1, py - carH / 2 + 2.5, carLen * 0.28, carH - 5, 2);
        ctx.fill();

        // Brake glow
        if (v.braking) {
          ctx.fillStyle = v.hardBraking ? "#ef4444" : "#f87171";
          ctx.shadowColor = "#ef4444";
          ctx.shadowBlur = v.hardBraking ? 10 : 5;
          ctx.fillRect(px - carLen / 2 - 1.5, py - 5, 2.5, 4);
          ctx.fillRect(px - carLen / 2 - 1.5, py + 1, 2.5, 4);
          ctx.shadowBlur = 0;
        }
      }

      // Draw BRT / Metrobüs vehicles
      for (const bus of sim.buses) {
        const bx = padX + (bus.x / sim.corridorLength) * roadW;
        const by = busTop + busLaneH / 2 + 3;
        const busW = 36;
        const busH = 18;

        ctx.fillStyle = bus.dwellTimer > 0 ? "#10b981" : "#34d399";
        drawRoundedRect(ctx, bx - busW / 2, by - busH / 2, busW, busH, 4);
        ctx.fill();

        ctx.fillStyle = "#064e3b";
        ctx.fillRect(bx - busW / 2 + 4, by - busH / 2 + 3, busW - 11, busH - 6);

        ctx.fillStyle = "#ecfdf5";
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText("BRT", bx - 1, by + 3);

        if (bus.dwellTimer > 0) {
          ctx.strokeStyle = "#fbbf24";
          ctx.lineWidth = 1.6;
          drawRoundedRect(ctx, bx - busW / 2 - 2, by - busH / 2 - 2, busW + 4, busH + 4, 5);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    function renderChartCanvas() {
      const canvas = el.chartCanvas;
      const { width, height, dpr } = resizeCanvasToParent(canvas);
      const ctx = canvas.getContext("2d");
      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.clearRect(0, 0, width, height);

      const pad = { top: 14, right: 36, bottom: 26, left: 36 };
      const plotW = Math.max(40, width - pad.left - pad.right);
      const plotH = Math.max(40, height - pad.top - pad.bottom);

      // Grid lines
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      ctx.font = '500 10px "JetBrains Mono", monospace';

      for (let i = 0; i <= 4; i++) {
        const y = pad.top + (plotH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();

        const speedTick = Math.round(120 - i * 30);
        const congTick = Math.round(100 - i * 25);

        ctx.fillStyle = "rgba(34, 211, 238, 0.7)";
        ctx.textAlign = "right";
        ctx.fillText(String(speedTick), pad.left - 6, y + 3);

        ctx.fillStyle = "rgba(245, 158, 11, 0.75)";
        ctx.textAlign = "left";
        ctx.fillText(`${congTick}%`, pad.left + plotW + 6, y + 3);
      }

      const speedHist = analytics.speedHistory;
      const congHist = analytics.congestionHistory;
      const count = speedHist.length;
      if (count < 2) {
        ctx.restore();
        return;
      }

      const stepX = plotW / Math.max(1, 59);
      const startX = pad.left + (60 - count) * stepX;

      function drawSeries(values, maxScale, strokeColor, fillTop) {
        ctx.beginPath();
        for (let i = 0; i < values.length; i++) {
          const x = startX + i * stepX;
          const clamped = Math.max(0, Math.min(maxScale, values[i]));
          const y = pad.top + plotH - (clamped / maxScale) * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Subtle area fill
        const lastX = startX + (values.length - 1) * stepX;
        ctx.lineTo(lastX, pad.top + plotH);
        ctx.lineTo(startX, pad.top + plotH);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
        grad.addColorStop(0, fillTop);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.fill();
      }

      drawSeries(congHist, 100, "#f59e0b", "rgba(245, 158, 11, 0.16)");
      drawSeries(speedHist, 120, "#22d3ee", "rgba(34, 211, 238, 0.2)");

      ctx.fillStyle = "rgba(148, 163, 184, 0.6)";
      ctx.textAlign = "center";
      ctx.fillText("Zaman Penceresi (Canlı Telemetri)", pad.left + plotW / 2, height - 7);

      ctx.restore();
    }

    // Event Bindings
    function togglePlayPause() {
      isPlaying = !isPlaying;
      el.playPauseIcon.textContent = isPlaying ? "⏸" : "▶";
      el.playPauseText.textContent = isPlaying ? "Duraklat" : "Oynat";
    }

    el.btnPlayPause.addEventListener("click", togglePlayPause);

    el.btnReset.addEventListener("click", () => {
      applyParameters(currentParams, true);
      showToast("Simülasyon başlangıç durumuna sıfırlandı.", "success");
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
        showToast("Baz senaryo karşılaştırması temizlendi.");
      } else if (lastKpis) {
        const snap = analytics.saveBaseline(lastKpis, currentParams);
        el.baselineBtnText.textContent = "Bazı Temizle";
        el.baselineBadge.textContent = `Baz: ${snap.savedAt}`;
        el.baselineBadge.classList.remove("hidden");
        showToast("Mevcut KPI değerleri baz olarak kaydedildi.", "success");
      }
      if (lastKpis) {
        updateKpiDom(lastKpis, sim.getTelemetry(), false);
      }
    });

    el.selectCity.addEventListener("change", (e) => {
      applyParameters({ city: e.target.value }, false);
    });

    el.timeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        applyParameters({ timeSlot: btn.dataset.timeslot }, false);
      });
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
      el[domKey].addEventListener("input", (e) => {
        applyParameters({ [paramKey]: Number(e.target.value) }, false);
      });
    }

    // JSON Preview Drawer
    el.jsonPreviewToggle.addEventListener("click", () => {
      const isHidden = el.jsonPreviewBody.classList.toggle("hidden");
      el.jsonPreviewToggle.setAttribute("aria-expanded", String(!isHidden));
      el.jsonToggleArrow.textContent = isHidden ? "▾ Göster" : "▴ Gizle";
    });

    // Export JSON
    el.btnExportJson.addEventListener("click", () => {
      const payload = Presets.buildExportPayload(currentParams);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `simlab-trafik-${currentParams.city}-${currentParams.timeSlot}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("Senaryo JSON dosyası indirildi.", "success");
    });

    // Copy JSON
    el.btnCopyJson.addEventListener("click", async () => {
      const text = JSON.stringify(Presets.buildExportPayload(currentParams), null, 2);
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          showToast("JSON verisi panoya kopyalandı.", "success");
        } else {
          throw new Error("Clipboard API unavailable");
        }
      } catch (_err) {
        const tmp = document.createElement("textarea");
        tmp.value = text;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        tmp.remove();
        showToast("JSON verisi panoya kopyalandı.", "success");
      }
    });

    // Import Modal
    function openImportModal() {
      el.importFeedback.classList.add("hidden");
      el.importFeedback.textContent = "";
      el.importFileName.textContent = "Dosya seçilmedi";
      el.importTextarea.value = el.jsonPreviewCode.textContent;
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
      if (!rawText) {
        el.importFeedback.className = "import-feedback error";
        el.importFeedback.textContent = "Lütfen geçerli bir JSON metni yapıştırın.";
        el.importFeedback.classList.remove("hidden");
        return;
      }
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

      applyParameters(result.payload.parameters, true);
      closeImportModal();
      if (result.warnings.length > 0) {
        showToast(`JSON yüklendi (${result.warnings.length} uyarı).`, "warn");
      } else {
        showToast("JSON senaryosu başarıyla uygulandı.", "success");
      }
    });

    // Keyboard shortcut: Space to play/pause
    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(tag)) return;
      if (!el.importModal.classList.contains("hidden")) {
        if (e.key === "Escape") closeImportModal();
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        togglePlayPause();
      }
    });

    // Animation Loop
    function frame(ts) {
      if (lastFrameTs === null) lastFrameTs = ts;
      const elapsedSec = Math.min(0.05, Math.max(0.005, (ts - lastFrameTs) / 1000));
      lastFrameTs = ts;

      if (isPlaying) {
        const telemetry = sim.step(elapsedSec * simSpeed * 1.4);
        lastKpis = analytics.update(telemetry, currentParams, false);

        if (ts - lastDomUpdate > 240) {
          lastDomUpdate = ts;
          updateKpiDom(lastKpis, telemetry, false);
        }
      }

      renderSimulationCanvas();
      renderChartCanvas();
      global.requestAnimationFrame(frame);
    }

    // Boot
    syncControlsFromParams();
    const initialTelemetry = sim.getTelemetry();
    lastKpis = analytics.update(initialTelemetry, currentParams, true);
    updateKpiDom(lastKpis, initialTelemetry, true);
    renderSimulationCanvas();
    renderChartCanvas();
    global.requestAnimationFrame(frame);
  });
})(typeof window !== "undefined" ? window : globalThis);
