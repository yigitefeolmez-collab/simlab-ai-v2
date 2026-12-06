(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});

  class MapView {
    constructor(options) {
      this.containerEl = options.containerEl;
      this.fallbackCanvas = options.fallbackCanvas;
      this.drawerEl = options.drawerEl;
      this.onRegionSelect = options.onRegionSelect || null;

      this.activeLayer = "economy";
      this.lastSimResult = null;
      this.selectedRegionId = null;
      this.leafletMap = null;
      this.layerGroup = null;
      this.usingFallback = false;
      this.fallbackPins = [];
      this.viewBox = { centerLat: 39.5, centerLng: 32.0, spanLng: 28 };

      this._init();
    }

    _init() {
      if (global.L && this.containerEl) {
        try {
          this.leafletMap = global.L.map(this.containerEl, {
            center: [39.6, 31.8],
            zoom: 5,
            zoomControl: false,
            attributionControl: true
          });

          global.L.control.zoom({ position: "bottomright" }).addTo(this.leafletMap);

          const tileLayer = global.L.tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
            {
              attribution: "Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, NRCAN, Esri Japan, METI, Esri China (Hong Kong), Esri (Thailand), TomTom",
              maxZoom: 18
            }
          );

          let tileErrors = 0;
          tileLayer.on("tileerror", () => {
            tileErrors++;
            if (tileErrors >= 6 && !this.usingFallback) {
              this._activateFallback();
            }
          });

          tileLayer.addTo(this.leafletMap);
          this.layerGroup = global.L.layerGroup().addTo(this.leafletMap);
        } catch (_err) {
          this._activateFallback();
        }
      } else {
        this._activateFallback();
      }

      if (this.fallbackCanvas) {
        this.fallbackCanvas.addEventListener("click", (e) => {
          if (!this.usingFallback) return;
          const rect = this.fallbackCanvas.getBoundingClientRect();
          const cx = e.clientX - rect.left;
          const cy = e.clientY - rect.top;
          let hit = null;
          let bestDist = 24;
          for (const pin of this.fallbackPins) {
            const d = Math.hypot(cx - pin.px, cy - pin.py);
            if (d < bestDist) {
              bestDist = d;
              hit = pin.region;
            }
          }
          if (hit) {
            this.selectRegion(hit.id);
          }
        });
      }
    }

    _activateFallback() {
      this.usingFallback = true;
      if (this.containerEl) this.containerEl.classList.add("hidden");
      if (this.fallbackCanvas) this.fallbackCanvas.classList.remove("hidden");
      this._renderFallback();
    }

    setLayer(layerName) {
      this.activeLayer = layerName;
      if (this.lastSimResult) {
        this.update(this.lastSimResult);
      }
    }

    focusScope(scope) {
      if (scope === "turkey") {
        this.viewBox = { centerLat: 39.2, centerLng: 34.5, spanLng: 20 };
        if (this.leafletMap && !this.usingFallback) {
          this.leafletMap.setView([39.2, 34.5], 6, { animate: true });
        }
      } else {
        this.viewBox = { centerLat: 39.0, centerLng: 22.0, spanLng: 165 };
        if (this.leafletMap && !this.usingFallback) {
          const isHist = this.lastSimResult && this.lastSimResult.regionMode === "historical";
          this.leafletMap.setView(isHist ? [46.0, 26.0] : [36.0, 22.0], isHist ? 4 : 2, { animate: true });
        }
      }
      if (this.usingFallback) this._renderFallback();
    }

    invalidateSize() {
      if (this.leafletMap && !this.usingFallback) {
        setTimeout(() => {
          this.leafletMap.invalidateSize();
        }, 60);
      } else if (this.usingFallback) {
        this._renderFallback();
      }
    }

    _getMetricForLayer(region) {
      if (this.activeLayer === "demography") {
        return {
          valueText: `${region.demoScore}/100`,
          color: region.demoScore >= 70 ? "#188038" : region.demoScore >= 45 ? "#1a73e8" : "#d97706",
          radiusScale: Math.max(12, Math.min(34, region.demoScore * 0.34)),
          shortLabel: `Beşeri ${region.demoScore}`
        };
      }
      if (this.activeLayer === "risk") {
        const risk = region.politicalRisk;
        return {
          valueText: `${risk}/100 Risk`,
          color: risk >= 65 ? "#d93025" : risk >= 42 ? "#d97706" : "#188038",
          radiusScale: Math.max(12, Math.min(34, risk * 0.34)),
          shortLabel: `Risk ${risk}`
        };
      }
      if (this.activeLayer === "markets") {
        const sign = region.econImpactPct >= 0 ? "+" : "";
        return {
          valueText: `${sign}${region.econImpactPct}%`,
          color: region.econImpactPct >= 3 ? "#1a73e8" : region.econImpactPct >= -2 ? "#0f766e" : "#d93025",
          radiusScale: Math.max(14, Math.min(34, 16 + Math.abs(region.econImpactPct) * 0.55)),
          shortLabel: `${sign}${region.econImpactPct}%`
        };
      }
      // economy default
      const sign = region.econImpactPct >= 0 ? "+" : "";
      return {
        valueText: `${sign}${region.econImpactPct}%`,
        color: region.econImpactPct >= 4 ? "#188038" : region.econImpactPct >= 0 ? "#1a73e8" : "#d93025",
        radiusScale: Math.max(14, Math.min(34, 15 + Math.abs(region.econImpactPct) * 0.55)),
        shortLabel: `${sign}${region.econImpactPct}%`
      };
    }

    update(simResult) {
      this.lastSimResult = simResult;
      const regions = simResult.regionImpacts || [];
      if (!this.selectedRegionId || !regions.some((r) => r.id === this.selectedRegionId)) {
        this.selectedRegionId = regions[0] ? regions[0].id : null;
      }

      if (this.leafletMap && this.layerGroup && !this.usingFallback) {
        this.layerGroup.clearLayers();
        for (const r of regions) {
          const metric = this._getMetricForLayer(r);
          const isSelected = r.id === this.selectedRegionId;

          const circle = global.L.circleMarker([r.lat, r.lng], {
            radius: metric.radiusScale,
            color: metric.color,
            weight: isSelected ? 3 : 1.5,
            fillColor: metric.color,
            fillOpacity: isSelected ? 0.32 : 0.18
          });

          const pinTitle = r.name.split(" (")[0].split(" – ")[0].split(" & ")[0];
          const alignClass = r.pinAlign === "left" ? " pin-left" : "";
          const iconHtml = `
            <div class="gmap-pin${alignClass} ${isSelected ? "selected" : ""}" style="--pin-color: ${metric.color}">
              <span class="gmap-pin-dot"></span>
              <span class="gmap-pin-text">${pinTitle} · ${metric.shortLabel}</span>
            </div>
          `;

          const marker = global.L.marker([r.lat, r.lng], {
            icon: global.L.divIcon({
              className: "gmap-div-icon",
              html: iconHtml,
              iconSize: [0, 0],
              iconAnchor: [0, 0]
            })
          });

          circle.on("click", () => this.selectRegion(r.id));
          marker.on("click", () => this.selectRegion(r.id));

          circle.addTo(this.layerGroup);
          marker.addTo(this.layerGroup);
        }
      }

      if (this.usingFallback) {
        this._renderFallback();
      }

      this._renderDrawer();
    }

    selectRegion(regionId) {
      this.selectedRegionId = regionId;
      if (this.lastSimResult) {
        this.update(this.lastSimResult);
        if (this.onRegionSelect) {
          const r = this.lastSimResult.regionImpacts.find((x) => x.id === regionId);
          if (r) this.onRegionSelect(r);
        }
      }
    }

    _renderDrawer() {
      if (!this.drawerEl || !this.lastSimResult) return;
      const r = (this.lastSimResult.regionImpacts || []).find((x) => x.id === this.selectedRegionId);
      if (!r) {
        this.drawerEl.innerHTML = `<p class="muted-note">Haritadaki bir bölge pinine tıklayın.</p>`;
        return;
      }

      const sign = r.econImpactPct >= 0 ? "+" : "";
      const econClass = r.econImpactPct >= 0 ? "val-good" : "val-bad";
      const riskClass = r.politicalRisk >= 65 ? "val-bad" : r.politicalRisk >= 42 ? "val-warn" : "val-good";

      this.drawerEl.innerHTML = `
        <div class="region-card-head">
          <span class="region-badge">${this.lastSimResult.regionMode === "historical" ? "Tarihsel Odak" : "Küresel Merkez"}</span>
          <h3>${r.name}</h3>
          <p class="region-role">${r.role}</p>
        </div>

        <div class="region-metrics">
          <div class="region-metric">
            <span>Ekonomik Etki</span>
            <strong class="${econClass}">${sign}${r.econImpactPct}%</strong>
          </div>
          <div class="region-metric">
            <span>Beşeri Sermaye</span>
            <strong>${r.demoScore}/100</strong>
          </div>
          <div class="region-metric">
            <span>Siyasi / Risk</span>
            <strong class="${riskClass}">${r.politicalRisk}/100</strong>
          </div>
          ${
            r.projectedPopM !== null
              ? `<div class="region-metric"><span>Bölge Nüfus Payı</span><strong>${r.projectedPopM}M</strong></div>`
              : `<div class="region-metric"><span>Koordinat</span><strong>${r.lat.toFixed(1)}°, ${r.lng.toFixed(1)}°</strong></div>`
          }
        </div>

        <div class="region-inst">
          <strong>Bağlı Kurumlar &amp; Aktörler:</strong>
          <p>${r.institutions}</p>
        </div>
      `;
    }

    _renderFallback() {
      if (!this.fallbackCanvas || !this.lastSimResult) return;
      const canvas = this.fallbackCanvas;
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(300, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      const ctx = canvas.getContext("2d");
      ctx.save();
      ctx.scale(dpr, dpr);

      // Google-Maps-like light water & grid background
      ctx.fillStyle = "#dbeafe";
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const vb = this.viewBox;
      const spanLat = vb.spanLng * (h / w) * 0.72;
      const project = (lat, lng) => ({
        x: w * 0.5 + ((lng - vb.centerLng) / vb.spanLng) * w,
        y: h * 0.5 - ((lat - vb.centerLat) / spanLat) * h
      });

      // Soft landmass silhouette around Eurasia/Anatolia/Americas
      ctx.fillStyle = "#f1f5f9";
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.5;
      const regions = this.lastSimResult.regionImpacts || [];
      this.fallbackPins = [];

      // Draw gentle connecting routes between Ankara/Istanbul and external hubs
      const hub = regions[0];
      if (hub) {
        const hp = project(hub.lat, hub.lng);
        ctx.strokeStyle = "rgba(26, 115, 232, 0.22)";
        ctx.setLineDash([5, 5]);
        for (const r of regions.slice(1)) {
          const p = project(r.lat, r.lng);
          ctx.beginPath();
          ctx.moveTo(hp.x, hp.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      for (const r of regions) {
        const p = project(r.lat, r.lng);
        const metric = this._getMetricForLayer(r);
        const isSel = r.id === this.selectedRegionId;

        ctx.beginPath();
        ctx.arc(p.x, p.y, metric.radiusScale * 0.85, 0, Math.PI * 2);
        ctx.fillStyle = metric.color + "33";
        ctx.fill();
        ctx.strokeStyle = metric.color;
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = metric.color;
        ctx.fill();

        const label = `${r.name.split(" (")[0]} (${metric.shortLabel})`;
        ctx.font = '600 11px "Inter", sans-serif';
        const tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = isSel ? "#0f172a" : "#ffffff";
        ctx.fillRect(p.x + 8, p.y - 11, tw, 20);
        ctx.strokeStyle = isSel ? "#0f172a" : "#cbd5e1";
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x + 8, p.y - 11, tw, 20);
        ctx.fillStyle = isSel ? "#ffffff" : "#0f172a";
        ctx.textAlign = "left";
        ctx.fillText(label, p.x + 14, p.y + 3);

        this.fallbackPins.push({ px: p.x, py: p.y, region: r });
      }

      ctx.restore();
    }
  }

  SimLab.MapView = MapView;
})(typeof window !== "undefined" ? window : globalThis);
