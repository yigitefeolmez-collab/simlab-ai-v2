(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});

  const MAX_HISTORY = 60;

  class AnalyticsEngine {
    constructor() {
      this.smoothed = null;
      this.speedHistory = [];
      this.congestionHistory = [];
      this.baseline = null;
      this.lastSampleTime = -1;
    }

    reset() {
      this.smoothed = null;
      this.speedHistory = [];
      this.congestionHistory = [];
      this.lastSampleTime = -1;
    }

    saveBaseline(kpis, params) {
      this.baseline = {
        kpis: { ...kpis },
        params: { ...params },
        savedAt: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      };
      return this.baseline;
    }

    clearBaseline() {
      this.baseline = null;
    }

    update(telemetry, params, forceSample) {
      const cityMeta = SimLab.Presets.CITIES[params.city] || SimLab.Presets.CITIES.istanbul;
      const slotMeta = SimLab.Presets.TIME_SLOTS[params.timeSlot] || SimLab.Presets.TIME_SLOTS.aksam;

      const avgSpeed = Math.max(4, telemetry.avgSpeed);
      const congestion = Math.max(0, Math.min(100, telemetry.congestion));
      const throughput = Math.max(0, telemetry.throughput);

      // Logit-inspired mode share for public transit (%)
      const headwayPenalty = (params.headway - 4) * 0.11;
      const farePenalty = (params.fare - 15) * 0.032;
      const roadCongestionPush = (congestion / 100) * 1.15;
      const utility =
        (cityMeta.baseTransitPref - 0.25) * 2.2 +
        slotMeta.transitBoost * 2.0 +
        roadCongestionPush -
        headwayPenalty -
        farePenalty;
      const transitShare = Math.max(8, Math.min(78, (1 / (1 + Math.exp(-utility))) * 68 + 6));

      // Travel time for a 10 km urban trip (minutes)
      const travelTime10km = (10 / Math.max(6, avgSpeed)) * 60;

      // CO2 per vehicle-km (g/km): stop-and-go braking & low speed raise emissions; AV smoothness & transit shift reduce them
      const speedGapFactor = Math.max(0, 1 - avgSpeed / 58);
      const stopGoPenalty = telemetry.brakingRate * 1.45;
      const avBenefit = (params.otonomOran / 100) * 24;
      const transitOffset = (transitShare / 100) * 32;
      const co2PerKm = Math.max(
        68,
        Math.min(340, 148 + speedGapFactor * 85 + stopGoPenalty - avBenefit - transitOffset)
      );

      // Safety score (/100): improves with higher AV ratio and lower reaction time / hard-braking rate
      const reactionPenalty = Math.max(0, (params.tepkiSuresi - 280) / 28);
      const hardBrakePenalty = Math.min(28, telemetry.hardBrakingCount * 2.6 + telemetry.brakingRate * 0.22);
      const speedPenalty = Math.max(0, (params.hizLimiti - 90) * 0.28);
      const avBonus = (params.otonomOran / 100) * 24;
      const laneBonus = ((params.laneEff - 50) / 50) * 8;
      const safetyScore = Math.max(18, Math.min(99, 78 + avBonus + laneBonus - reactionPenalty - hardBrakePenalty - speedPenalty));

      const instant = {
        avgSpeed,
        congestion,
        throughput,
        transitShare,
        travelTime10km,
        co2PerKm,
        safetyScore
      };

      if (!this.smoothed) {
        this.smoothed = { ...instant };
      } else {
        const alpha = 0.18;
        for (const key of Object.keys(instant)) {
          this.smoothed[key] = this.smoothed[key] * (1 - alpha) + instant[key] * alpha;
        }
      }

      if (forceSample || this.lastSampleTime < 0 || telemetry.simTime - this.lastSampleTime >= 0.45) {
        this.lastSampleTime = telemetry.simTime;
        this.speedHistory.push(Number(this.smoothed.avgSpeed.toFixed(1)));
        this.congestionHistory.push(Number(this.smoothed.congestion.toFixed(1)));
        if (this.speedHistory.length > MAX_HISTORY) this.speedHistory.shift();
        if (this.congestionHistory.length > MAX_HISTORY) this.congestionHistory.shift();
      }

      return { ...this.smoothed };
    }

    computeDeltas(current) {
      if (!this.baseline) return null;
      const base = this.baseline.kpis;
      return {
        avgSpeed: current.avgSpeed - base.avgSpeed,
        congestion: current.congestion - base.congestion,
        throughput: current.throughput - base.throughput,
        transitShare: current.transitShare - base.transitShare,
        travelTime10km: current.travelTime10km - base.travelTime10km,
        co2PerKm: current.co2PerKm - base.co2PerKm,
        safetyScore: current.safetyScore - base.safetyScore
      };
    }

    generateInsights(params, kpis) {
      const cityMeta = SimLab.Presets.CITIES[params.city] || SimLab.Presets.CITIES.istanbul;
      const slotMeta = SimLab.Presets.TIME_SLOTS[params.timeSlot] || SimLab.Presets.TIME_SLOTS.aksam;
      const insights = [];

      // 1. Reaction time & AV insight
      if (params.tepkiSuresi >= 600 && params.otonomOran < 40) {
        const estSpeedGain = Math.round(6 + (40 - params.otonomOran) * 0.18 + (params.tepkiSuresi - 550) * 0.015);
        insights.push({
          tone: "warning",
          title: "Fren Şok Dalgası Riski Yüksek",
          body: `${cityMeta.name} ${slotMeta.name.toLowerCase()} senaryosunda ${params.tepkiSuresi} ms insan tepki süresi ve %${params.otonomOran} otonom oranıyla takip mesafesi dalgalanıyor. Otonom oranı %45 bandına çekmek ortalama hızı yaklaşık +%${estSpeedGain} artırabilir.`
        });
      } else if (params.otonomOran >= 60) {
        insights.push({
          tone: "positive",
          title: "Otonom Akış Stabilizasyonu Aktif",
          body: `%${params.otonomOran} otonom araç payı sayesinde takip mesafeleri sıkılaşıyor ve dur-kalk şok dalgaları sönümleniyor. Güvenlik skoru ${Math.round(kpis.safetyScore)}/100 seviyesinde.`
        });
      } else {
        insights.push({
          tone: "info",
          title: "Karma Filo Dengesi",
          body: `${params.tepkiSuresi} ms tepki süresiyle karma trafik akışı kontrollü ilerliyor. Tepki süresini 500 ms altına indiren sürücü destek sistemleri akış kapasitesini belirgin iyileştirir.`
        });
      }

      // 2. Lane efficiency bottleneck insight
      if (params.laneEff < 80) {
        const lostPct = 100 - params.laneEff;
        insights.push({
          tone: "danger",
          title: `Koridor Darboğazı (%${params.laneEff} Şerit Verimi)`,
          body: `Hatalı şerit ihlali/katılım kaynaklı %${lostPct} verim kaybı orta kesimde darboğaz oluşturuyor. Şerit verimliliğini %88 üzerine çıkarmak 10 km seyahat süresini (${kpis.travelTime10km.toFixed(1)} dk) ~${Math.max(1.2, (88 - params.laneEff) * 0.16).toFixed(1)} dk kısaltır.`
        });
      } else {
        insights.push({
          tone: "positive",
          title: "Yüksek Şerit Disiplini",
          body: `%${params.laneEff} şerit verimliliği sayesinde koridorda darboğaz kaynaklı yığılma minimumda kalıyor ve akış ${Math.round(kpis.throughput)} araç/saat düzeyinde korunuyor.`
        });
      }

      // 3. Public transit headway & fare insight
      if (params.headway <= 5 && params.fare <= 20) {
        insights.push({
          tone: "positive",
          title: "Güçlü Toplu Taşıma Çekiciliği",
          body: `${params.headway} dk sefer aralığı ve ${params.fare} TL biniş ücreti metrobüs hattını cazip tutarak yolculukların %${Math.round(kpis.transitShare)}'ini toplu taşımaya yönlendiriyor.`
        });
      } else if (params.headway >= 9 || params.fare >= 30) {
        insights.push({
          tone: "warning",
          title: "Toplu Taşıma Mod Kaybı Uyarısı",
          body: `${params.headway} dk bekleme süresi ve ${params.fare} TL ücret bireysel araç tercihini tetikliyor. Sefer aralığını 5 dk altına çekmek özel araç yoğunluğunu azaltabilir.`
        });
      } else {
        insights.push({
          tone: "info",
          title: "Toplu Taşıma Denge Noktası",
          body: `${params.headway} dk sefer sıklığı ve ${params.fare} TL ücret ile toplu taşıma payı %${Math.round(kpis.transitShare)}. Pik saatlerde sefer aralığını 1–2 dk kısaltmak CO₂ emisyonunu düşürür.`
        });
      }

      // 4. City + density summary
      if (kpis.congestion >= 50) {
        insights.push({
          tone: "danger",
          title: `${cityMeta.name} Pik Saat Yüklenmesi`,
          body: `${params.aracSayisi} araçlık yoğunluk ve %${Math.round(kpis.congestion)} tıkanıklık seviyesiyle 10 km geçiş ${kpis.travelTime10km.toFixed(1)} dk sürüyor. Hız limitini (${params.hizLimiti} km/s) tek başına artırmak yerine şerit verimi ve toplu taşımaya odaklanın.`
        });
      } else {
        insights.push({
          tone: "info",
          title: `${cityMeta.name} — ${slotMeta.ambientLabel}`,
          body: `Mevcut senaryoda ortalama hız ${kpis.avgSpeed.toFixed(1)} km/s, tahmini CO₂ salımı ${Math.round(kpis.co2PerKm)} g/km·araç olarak hesaplanıyor.`
        });
      }

      return insights;
    }
  }

  SimLab.AnalyticsEngine = AnalyticsEngine;
})(typeof window !== "undefined" ? window : globalThis);
