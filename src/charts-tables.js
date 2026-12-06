(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});

  function getChartColors() {
    const isDark =
      typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-theme") === "dark";
    return isDark
      ? {
          grid: "rgba(148, 163, 184, 0.14)",
          text: "#94a3b8",
          ink: "#f1f5f9",
          blue: "#38bdf8",
          amber: "#fbbf24",
          green: "#34d399",
          purple: "#a78bfa",
          red: "#fb7185"
        }
      : {
          grid: "rgba(15, 23, 42, 0.08)",
          text: "#64748b",
          ink: "#0f172a",
          blue: "#1a73e8",
          amber: "#d97706",
          green: "#188038",
          purple: "#6d28d9",
          red: "#d93025"
        };
  }

  function prepCanvas(canvas) {
    if (!canvas || !canvas.parentElement) return null;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, global.devicePixelRatio || 1);
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(180, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function renderDualLineChart(canvas, years, config) {
    const prep = prepCanvas(canvas);
    if (!prep || !years || years.length < 2) {
      if (prep) prep.ctx.restore();
      return;
    }

    const { ctx, w, h } = prep;
    const C = getChartColors();
    const pad = { top: 18, right: 44, bottom: 28, left: 42 };
    const pw = Math.max(40, w - pad.left - pad.right);
    const ph = Math.max(40, h - pad.top - pad.bottom);

    const valsA = years.map((y) => y[config.keyA]);
    const valsB = years.map((y) => y[config.keyB]);

    const minA = config.minA !== undefined ? config.minA : Math.floor(Math.min(...valsA, 0) - 2);
    const maxA = config.maxA !== undefined ? config.maxA : Math.ceil(Math.max(...valsA, 6) + 2);
    const minB = config.minB !== undefined ? config.minB : Math.floor(Math.min(...valsB, 0) - 2);
    const maxB = config.maxB !== undefined ? config.maxB : Math.ceil(Math.max(...valsB, 10) + 4);

    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {
      const yPos = pad.top + (ph * i) / 4;
      ctx.strokeStyle = C.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, yPos);
      ctx.lineTo(pad.left + pw, yPos);
      ctx.stroke();

      const tickA = maxA - ((maxA - minA) * i) / 4;
      const tickB = maxB - ((maxB - minB) * i) / 4;

      ctx.fillStyle = config.colorA(C);
      ctx.textAlign = "right";
      ctx.fillText(tickA.toFixed(config.decA || 0), pad.left - 6, yPos + 3.5);

      ctx.fillStyle = config.colorB(C);
      ctx.textAlign = "left";
      ctx.fillText(tickB.toFixed(config.decB || 0), pad.left + pw + 6, yPos + 3.5);
    }

    // X-axis year ticks
    const stepCount = years.length - 1;
    const labelStride = Math.max(1, Math.ceil(stepCount / 5));
    ctx.fillStyle = C.text;
    ctx.textAlign = "center";
    for (let i = 0; i < years.length; i++) {
      if (i % labelStride === 0 || i === years.length - 1) {
        const x = pad.left + (i / Math.max(1, stepCount)) * pw;
        ctx.fillText(String(years[i].year), x, h - 8);
      }
    }

    function drawLine(vals, minV, maxV, color) {
      const span = Math.max(0.001, maxV - minV);
      ctx.beginPath();
      for (let i = 0; i < vals.length; i++) {
        const x = pad.left + (i / Math.max(1, stepCount)) * pw;
        const y = pad.top + ph - ((vals[i] - minV) / span) * ph;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // End dot
      const lastX = pad.left + pw;
      const lastY = pad.top + ph - ((vals[vals.length - 1] - minV) / span) * ph;
      ctx.beginPath();
      ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }

    drawLine(valsB, minB, maxB, config.colorB(C));
    drawLine(valsA, minA, maxA, config.colorA(C));

    ctx.restore();
  }

  function renderDivergingBarChart(canvas, simResult) {
    const prep = prepCanvas(canvas);
    if (!prep || !simResult) {
      if (prep) prep.ctx.restore();
      return;
    }

    const { ctx, w, h } = prep;
    const C = getChartColors();

    const pickIds = ["bist100", "sp500", "gold", "usdtry"];
    const markets = (simResult.marketImpacts || []).filter((m) => pickIds.includes(m.id));
    const companies = (simResult.companyImpacts || []).filter((c) => ["thy", "asels", "kchol", "nvda"].includes(c.id));
    const banks = (simResult.bankImpacts || []).filter((b) => ["isbank", "jpm"].includes(b.id));

    const items = [
      ...markets.map((x) => ({ label: x.name.replace(" Baskısı (Kur Değişimi)", ""), val: x.simDeltaPct })),
      ...banks.map((x) => ({ label: x.name.replace("Türkiye İş Bankası (ISCTR)", "İş Bankası"), val: x.simDeltaPct })),
      ...companies.map((x) => ({ label: x.name.split(" (")[0], val: x.simDeltaPct }))
    ];

    const pad = { top: 12, right: 48, bottom: 14, left: 132 };
    const pw = Math.max(60, w - pad.left - pad.right);
    const ph = Math.max(60, h - pad.top - pad.bottom);
    const maxAbs = Math.max(15, ...items.map((x) => Math.abs(x.val)));
    const zeroX = pad.left + pw / 2;
    const rowH = ph / Math.max(1, items.length);

    // Zero axis
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(zeroX, pad.top);
    ctx.lineTo(zeroX, pad.top + ph);
    ctx.stroke();

    ctx.font = '500 11px "Inter", sans-serif';
    items.forEach((item, idx) => {
      const cy = pad.top + idx * rowH + rowH / 2;
      const barH = Math.min(14, rowH * 0.58);
      const barW = (Math.abs(item.val) / maxAbs) * (pw / 2 - 8);
      const isPos = item.val >= 0;
      const bx = isPos ? zeroX : zeroX - barW;

      // Label
      ctx.fillStyle = C.ink;
      ctx.textAlign = "right";
      ctx.fillText(item.label, pad.left - 10, cy + 4);

      // Bar
      ctx.fillStyle = isPos ? C.green : C.red;
      ctx.fillRect(bx, cy - barH / 2, Math.max(2, barW), barH);

      // Value
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.fillStyle = isPos ? C.green : C.red;
      ctx.textAlign = isPos ? "left" : "right";
      const sign = isPos ? "+" : "";
      const vx = isPos ? bx + Math.max(2, barW) + 6 : bx - 6;
      ctx.fillText(`${sign}${item.val.toFixed(1)}%`, vx, cy + 4);
      ctx.font = '500 11px "Inter", sans-serif';
    });

    ctx.restore();
  }

  function renderAllCharts(canvases, simResult) {
    if (!simResult) return;
    renderDualLineChart(canvases.econCanvas, simResult.years, {
      keyA: "gdpGrowth",
      keyB: "inflation",
      colorA: (C) => C.blue,
      colorB: (C) => C.amber,
      decA: 1,
      decB: 0
    });

    renderDualLineChart(canvases.demoCanvas, simResult.years, {
      keyA: "populationM",
      keyB: "humanCapitalIndex",
      minB: 0,
      maxB: 100,
      colorA: (C) => C.green,
      colorB: (C) => C.purple,
      decA: 1,
      decB: 0
    });

    renderDivergingBarChart(canvases.marketCanvas, simResult);
  }

  function formatDeltaBadge(val) {
    const sign = val >= 0 ? "+" : "";
    const cls = val >= 2 ? "delta-good" : val <= -2 ? "delta-bad" : "delta-neutral";
    return `<span class="table-delta ${cls}">${sign}${val.toFixed(1)}%</span>`;
  }

  function liveBadge(item) {
    return item && item.isLive ? ` <span class="live-badge">CANLI</span>` : "";
  }

  function renderPublicTable(containerEl, category, searchQuery, simResult) {
    if (!containerEl || !simResult) return;
    const q = String(searchQuery || "").trim().toLowerCase();

    let columns = [];
    let rows = [];

    if (category === "governments") {
      columns = ["Ülke / Merkez Bankası", "GSYH Referansı", "Politika Faizi & Enflasyon", "Kamu Borcu / GSYH", "Simülasyon Etkisi", "Kaynak"];
      rows = (simResult.governmentImpacts || []).map((g) => ({
        search: `${g.name} ${g.source}`.toLowerCase(),
        cells: [
          `<strong>${g.name}</strong>${liveBadge(g)}`,
          g.gdpRef,
          `${g.rateRef}<br><small class="muted-cell">Enflasyon: ${g.inflationRef} • İşsizlik: ${g.unemploymentRef}</small>`,
          `%${g.debtToGdp}`,
          formatDeltaBadge(g.simDeltaPct),
          `<span class="source-pill">${g.source}</span>`
        ]
      }));
    } else if (category === "markets") {
      columns = ["Endeks / Varlık", "Kategori", "Bölge", "Referans Seviye", "Senaryo Etkisi", "Kaynak"];
      rows = (simResult.marketImpacts || []).map((m) => ({
        search: `${m.name} ${m.category} ${m.region}`.toLowerCase(),
        cells: [
          `<strong>${m.name}</strong>${liveBadge(m)}`,
          m.category,
          m.region,
          m.refValue,
          formatDeltaBadge(m.simDeltaPct),
          `<span class="source-pill">${m.source}</span>`
        ]
      }));
    } else if (category === "funds") {
      columns = ["Fon / Kurum", "Yönetilen Varlık (AUM)", "Yatırım Odağı", "Senaryo Getiri Etkisi", "Kaynak"];
      rows = (simResult.fundImpacts || []).map((f) => ({
        search: `${f.name} ${f.focus}`.toLowerCase(),
        cells: [
          `<strong>${f.name}</strong>${liveBadge(f)}`,
          f.aumRef,
          f.focus,
          formatDeltaBadge(f.simDeltaPct),
          `<span class="source-pill">${f.source}</span>`
        ]
      }));
    } else if (category === "banks") {
      columns = ["Banka", "Bölge", "Kamuya Açık Ölçek", "Senaryo Değerleme Etkisi", "Kaynak"];
      rows = (simResult.bankImpacts || []).map((b) => ({
        search: `${b.name} ${b.region}`.toLowerCase(),
        cells: [
          `<strong>${b.name}</strong>${liveBadge(b)}`,
          b.region,
          b.refMetric,
          formatDeltaBadge(b.simDeltaPct),
          `<span class="source-pill">${b.source}</span>`
        ]
      }));
    } else {
      columns = ["Şirket", "Sektör", "Kamuya Açık Veri", "Senaryo Etkisi", "Kaynak"];
      rows = (simResult.companyImpacts || []).map((c) => ({
        search: `${c.name} ${c.sector}`.toLowerCase(),
        cells: [
          `<strong>${c.name}</strong>${liveBadge(c)}`,
          c.sector,
          c.refMetric,
          formatDeltaBadge(c.simDeltaPct),
          `<span class="source-pill">${c.source}</span>`
        ]
      }));
    }

    const filtered = q ? rows.filter((r) => r.search.includes(q)) : rows;

    if (filtered.length === 0) {
      containerEl.innerHTML = `<p class="muted-note" style="padding:16px;">Aramanızla eşleşen kayıt bulunamadı.</p>`;
      return;
    }

    const thead = `<thead><tr>${columns.map((c) => `<th>${c}</th>`).join("")}</tr></thead>`;
    const tbody = `<tbody>${filtered
      .map((r) => `<tr>${r.cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`)
      .join("")}</tbody>`;

    containerEl.innerHTML = `<table class="data-table">${thead}${tbody}</table>`;
  }

  SimLab.ChartsTables = {
    renderAllCharts,
    renderPublicTable
  };
})(typeof window !== "undefined" ? window : globalThis);
