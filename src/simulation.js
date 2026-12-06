(function (global) {
  "use strict";

  const SimLab = (global.SimLab = global.SimLab || {});

  const CORRIDOR_LENGTH = 1000;
  const GENERAL_LANES = 3;
  const STATION_POSITIONS = [240, 760];
  const BOTTLENECK_START = 460;
  const BOTTLENECK_END = 620;

  const HUMAN_PALETTE = [
    "#94a3b8",
    "#cbd5e1",
    "#64748b",
    "#60a5fa",
    "#f59e0b",
    "#a78bfa"
  ];

  function wrapPos(x) {
    const r = x % CORRIDOR_LENGTH;
    return r < 0 ? r + CORRIDOR_LENGTH : r;
  }

  function forwardDistance(fromX, toX) {
    let d = toX - fromX;
    if (d <= 0) d += CORRIDOR_LENGTH;
    return d;
  }

  class TrafficSimulation {
    constructor(initialParams) {
      this.corridorLength = CORRIDOR_LENGTH;
      this.generalLanes = GENERAL_LANES;
      this.stations = STATION_POSITIONS.map((x, idx) => ({
        id: idx + 1,
        x,
        name: idx === 0 ? "İstasyon A" : "İstasyon B",
        waiting: 12
      }));
      this.vehicles = [];
      this.buses = [];
      this.nextVehicleId = 1;
      this.simTime = 0;
      this.passedCount = 0;
      this.boardedPassengers = 0;
      this.flowWindow = [];
      this.params = { ...SimLab.Presets.DEFAULT_JSON.parameters, ...(initialParams || {}) };

      this.reset(this.params);
    }

    reset(params) {
      if (params) {
        this.params = { ...this.params, ...params };
      }
      this.vehicles = [];
      this.buses = [];
      this.simTime = 0;
      this.passedCount = 0;
      this.boardedPassengers = 0;
      this.flowWindow = [];
      this.stations.forEach((st) => {
        st.waiting = 10 + Math.round(Math.random() * 10);
      });

      this._spawnInitialVehicles();
      this._syncBuses();
      this._warmup(35);
    }

    _warmup(steps) {
      for (let i = 0; i < steps; i++) {
        this.step(0.08);
      }
    }

    _spawnInitialVehicles() {
      const count = this.params.aracSayisi;
      const autoTarget = Math.round((count * this.params.otonomOran) / 100);
      const speedLimitMs = (this.params.hizLimiti / 3.6) * 0.72;

      for (let i = 0; i < count; i++) {
        const lane = i % GENERAL_LANES;
        const slotIndex = Math.floor(i / GENERAL_LANES);
        const perLane = Math.ceil(count / GENERAL_LANES);
        const spacing = CORRIDOR_LENGTH / Math.max(1, perLane);
        const jitter = (Math.random() - 0.5) * Math.min(10, spacing * 0.28);
        const x = wrapPos(slotIndex * spacing + lane * 9 + jitter);

        this.vehicles.push(this._createVehicle(x, lane, i < autoTarget, speedLimitMs * (0.75 + Math.random() * 0.25)));
      }

      this._rebalanceAutonomousFlag();
    }

    _createVehicle(x, lane, isAutonomous, initialV) {
      const id = this.nextVehicleId++;
      return {
        id,
        x: wrapPos(x),
        v: Math.max(1, initialV || 10),
        a: 0,
        lane,
        isAutonomous: Boolean(isAutonomous),
        length: isAutonomous ? 4.5 : 4.2 + (id % 3) * 0.25,
        braking: false,
        hardBraking: false,
        laneCooldown: Math.random() * 1.5,
        aggression: 0.88 + Math.random() * 0.24,
        noisePhase: Math.random() * Math.PI * 2,
        color: isAutonomous ? "#22d3ee" : HUMAN_PALETTE[id % HUMAN_PALETTE.length]
      };
    }

    _findBestSpawnSlot() {
      let bestLane = 0;
      let bestX = Math.random() * CORRIDOR_LENGTH;
      let bestGap = -1;

      for (let lane = 0; lane < GENERAL_LANES; lane++) {
        const laneCars = this.vehicles.filter((v) => v.lane === lane).sort((a, b) => a.x - b.x);
        if (laneCars.length === 0) {
          return { lane, x: Math.random() * CORRIDOR_LENGTH };
        }
        for (let i = 0; i < laneCars.length; i++) {
          const curr = laneCars[i];
          const next = laneCars[(i + 1) % laneCars.length];
          const gap = forwardDistance(curr.x, next.x);
          if (gap > bestGap) {
            bestGap = gap;
            bestLane = lane;
            bestX = wrapPos(curr.x + gap * 0.5);
          }
        }
      }

      return { lane: bestLane, x: bestX };
    }

    _rebalanceAutonomousFlag() {
      const targetAuto = Math.round((this.vehicles.length * this.params.otonomOran) / 100);
      let currentAuto = this.vehicles.filter((v) => v.isAutonomous).length;

      if (currentAuto < targetAuto) {
        for (const v of this.vehicles) {
          if (currentAuto >= targetAuto) break;
          if (!v.isAutonomous) {
            v.isAutonomous = true;
            v.color = "#22d3ee";
            currentAuto++;
          }
        }
      } else if (currentAuto > targetAuto) {
        for (let i = this.vehicles.length - 1; i >= 0; i--) {
          if (currentAuto <= targetAuto) break;
          const v = this.vehicles[i];
          if (v.isAutonomous) {
            v.isAutonomous = false;
            v.color = HUMAN_PALETTE[v.id % HUMAN_PALETTE.length];
            currentAuto--;
          }
        }
      }
    }

    _syncBuses() {
      const headway = this.params.headway;
      const desiredBuses = Math.max(1, Math.min(7, Math.round(14 / Math.max(2, headway))));
      if (this.buses.length !== desiredBuses) {
        this.buses = [];
        for (let i = 0; i < desiredBuses; i++) {
          this.buses.push({
            id: i + 1,
            x: wrapPos((i * CORRIDOR_LENGTH) / desiredBuses + 40),
            v: 13.5,
            length: 14,
            dwellTimer: 0,
            lastStationId: null,
            passengers: 24 + Math.round(Math.random() * 25),
            capacity: 110
          });
        }
      }
    }

    syncParameters(newParams) {
      const prev = this.params;
      this.params = { ...this.params, ...newParams };

      const targetCount = this.params.aracSayisi;
      if (this.vehicles.length < targetCount) {
        const diff = targetCount - this.vehicles.length;
        const speedMs = (this.params.hizLimiti / 3.6) * 0.68;
        for (let i = 0; i < diff; i++) {
          const slot = this._findBestSpawnSlot();
          this.vehicles.push(this._createVehicle(slot.x, slot.lane, false, speedMs));
        }
      } else if (this.vehicles.length > targetCount) {
        this.vehicles.length = targetCount;
      }

      if (
        prev.otonomOran !== this.params.otonomOran ||
        prev.aracSayisi !== this.params.aracSayisi
      ) {
        this._rebalanceAutonomousFlag();
      }

      if (prev.headway !== this.params.headway) {
        this._syncBuses();
      }
    }

    _getLeaderInLane(vehicle, laneCars) {
      if (laneCars.length <= 1) return null;
      const idx = laneCars.indexOf(vehicle);
      const leader = laneCars[(idx + 1) % laneCars.length];
      const gap = forwardDistance(vehicle.x, leader.x) - leader.length;
      return { leader, gap: Math.max(0.4, gap) };
    }

    _canChangeLane(vehicle, targetLane, allByLane) {
      if (targetLane < 0 || targetLane >= GENERAL_LANES) return false;
      if (this.params.laneEff < 76 && targetLane === GENERAL_LANES - 1 && vehicle.x > BOTTLENECK_START - 40 && vehicle.x < BOTTLENECK_END + 20) {
        return false;
      }
      const targetCars = allByLane[targetLane];
      const minFrontGap = vehicle.isAutonomous ? 11 : 16;
      const minRearGap = vehicle.isAutonomous ? 9 : 14;

      for (const other of targetCars) {
        const dFront = forwardDistance(vehicle.x, other.x) - other.length;
        const dRear = forwardDistance(other.x, vehicle.x) - vehicle.length;
        if (dFront < minFrontGap && dRear < minRearGap) {
          return false;
        }
        if (dFront >= 0 && dFront < minFrontGap) return false;
        if (dRear >= 0 && dRear < minRearGap) return false;
      }
      return true;
    }

    step(dt) {
      const safeDt = Math.min(0.1, Math.max(0.01, dt));
      this.simTime += safeDt;

      const cityMeta = SimLab.Presets.CITIES[this.params.city] || SimLab.Presets.CITIES.istanbul;
      const slotMeta = SimLab.Presets.TIME_SLOTS[this.params.timeSlot] || SimLab.Presets.TIME_SLOTS.aksam;

      const speedLimitMs = this.params.hizLimiti / 3.6;
      const laneEffNorm = this.params.laneEff / 100;
      const reactionSec = this.params.tepkiSuresi / 1000;
      const frictionFactor = cityMeta.friction * (0.94 + 0.08 * slotMeta.demandMultiplier);

      // Group vehicles by lane and sort by x
      const byLane = Array.from({ length: GENERAL_LANES }, () => []);
      for (const v of this.vehicles) {
        byLane[v.lane].push(v);
      }
      for (let l = 0; l < GENERAL_LANES; l++) {
        byLane[l].sort((a, b) => a.x - b.x);
      }

      let brakingCount = 0;
      let hardBrakingCount = 0;

      // Update private vehicles (IDM-inspired model)
      for (let l = 0; l < GENERAL_LANES; l++) {
        const laneCars = byLane[l];
        for (let i = 0; i < laneCars.length; i++) {
          const v = laneCars[i];
          v.laneCooldown = Math.max(0, v.laneCooldown - safeDt);

          const leaderInfo = this._getLeaderInLane(v, laneCars);

          // Bottleneck slowdown factor when lane efficiency < 90%
          let localMaxV = speedLimitMs * (v.isAutonomous ? 1.0 : Math.min(1.06, v.aggression));
          localMaxV = localMaxV / (0.92 + 0.08 * frictionFactor);

          const inBottleneckApproach = v.x >= BOTTLENECK_START - 45 && v.x <= BOTTLENECK_END;
          if (inBottleneckApproach && this.params.laneEff < 95) {
            const penalty = (1 - laneEffNorm) * (v.lane === GENERAL_LANES - 1 ? 0.92 : 0.56);
            localMaxV *= Math.max(0.32, 1 - penalty);
          }

          // Try lane change if blocked or bottlenecked in rightmost lane
          if (v.laneCooldown <= 0 && leaderInfo) {
            const slowAhead = leaderInfo.leader.v < localMaxV * 0.72 && leaderInfo.gap < 28;
            const avoidRightBottleneck =
              this.params.laneEff < 82 && v.lane === GENERAL_LANES - 1 && v.x > BOTTLENECK_START - 80 && v.x < BOTTLENECK_START + 20;

            if (slowAhead || avoidRightBottleneck) {
              const preferred = v.lane === GENERAL_LANES - 1 ? [v.lane - 1] : [v.lane - 1, v.lane + 1];
              for (const cand of preferred) {
                if (this._canChangeLane(v, cand, byLane)) {
                  v.lane = cand;
                  v.laneCooldown = v.isAutonomous ? 1.8 : 3.2;
                  break;
                }
              }
            }
          }

          // IDM parameters
          const desiredHeadway = v.isAutonomous
            ? 0.65
            : Math.max(0.75, 0.45 + reactionSec * 1.45);
          const minGap = v.isAutonomous ? 2.1 : 2.8 + reactionSec * 1.1;
          const maxAccel = v.isAutonomous ? 2.4 : 1.9;
          const comfDecel = v.isAutonomous ? 2.8 : 2.1;

          const freeTerm = 1 - Math.pow(Math.max(0, v.v) / Math.max(3, localMaxV), 4);
          let interactionTerm = 0;

          if (leaderInfo) {
            const s = Math.max(0.5, leaderInfo.gap);
            const deltaV = v.v - leaderInfo.leader.v;
            const sStar =
              minGap +
              Math.max(0, v.v * desiredHeadway + (v.v * deltaV) / (2 * Math.sqrt(maxAccel * comfDecel)));
            interactionTerm = Math.pow(sStar / s, 2);
          }

          // Human reaction-time perturbation creates phantom shockwaves at high density
          let humanJitter = 0;
          if (!v.isAutonomous) {
            const waveAmp = Math.max(0, (reactionSec - 0.35) * 0.85) * (0.7 + 0.3 * slotMeta.demandMultiplier);
            humanJitter = Math.sin(this.simTime * 1.7 + v.noisePhase) * waveAmp;
          }

          let acc = maxAccel * (freeTerm - interactionTerm) + humanJitter;
          acc = Math.max(-7.5, Math.min(2.9, acc));

          v.a = acc;
          const prevX = v.x;
          v.v = Math.max(0.3, Math.min(speedLimitMs * 1.08, v.v + acc * safeDt));
          v.x = wrapPos(v.x + v.v * safeDt);

          if (v.x < prevX) {
            this.passedCount += 1;
            this.flowWindow.push(this.simTime);
          }

          v.braking = acc < -0.55;
          v.hardBraking = acc < -2.1;
          if (v.braking) brakingCount++;
          if (v.hardBraking) hardBrakingCount++;
        }
      }

      // Station passenger arrivals
      const arrivalRatePerSec =
        (0.28 * cityMeta.demandFactor * slotMeta.demandMultiplier * (28 / Math.max(10, this.params.fare))) /
        Math.max(0.6, this.params.headway / 6);

      for (const st of this.stations) {
        st.waiting = Math.min(85, st.waiting + arrivalRatePerSec * safeDt);
      }

      // Update BRT / Metrobüs buses on dedicated lane
      const busMaxSpeed = Math.min(22, Math.max(11, (this.params.hizLimiti / 3.6) * 0.86));
      for (let i = 0; i < this.buses.length; i++) {
        const bus = this.buses[i];
        const nextBus = this.buses[(i + 1) % this.buses.length];
        const gapToNextBus =
          this.buses.length > 1 ? forwardDistance(bus.x, nextBus.x) - nextBus.length : 999;

        if (bus.dwellTimer > 0) {
          bus.dwellTimer = Math.max(0, bus.dwellTimer - safeDt);
          bus.v = 0;
          continue;
        }

        // Check if approaching a station
        let stoppingForStation = false;
        for (const st of this.stations) {
          const distToSt = forwardDistance(bus.x, st.x);
          if (distToSt < 12 && bus.lastStationId !== st.id) {
            bus.lastStationId = st.id;
            bus.dwellTimer = 1.6 + Math.min(1.8, st.waiting * 0.04);
            const boarding = Math.min(st.waiting, Math.max(2, bus.capacity - bus.passengers));
            const alighting = Math.min(bus.passengers, Math.round(bus.passengers * 0.28));
            bus.passengers = Math.max(6, Math.min(bus.capacity, bus.passengers - alighting + Math.round(boarding)));
            st.waiting = Math.max(0, st.waiting - boarding);
            this.boardedPassengers += boarding;
            bus.v = 0;
            stoppingForStation = true;
            break;
          } else if (distToSt > 60 && distToSt < 150 && bus.lastStationId === st.id) {
            bus.lastStationId = null;
          }
        }

        if (stoppingForStation) continue;

        let targetBusV = busMaxSpeed;
        if (gapToNextBus < 60) {
          targetBusV *= Math.max(0.2, (gapToNextBus - 12) / 48);
        }

        bus.v += (targetBusV - bus.v) * Math.min(1, safeDt * 2.2);
        bus.x = wrapPos(bus.x + bus.v * safeDt);
      }

      // Prune flow window to last 20 seconds of simTime
      const windowDuration = 20;
      while (this.flowWindow.length > 0 && this.simTime - this.flowWindow[0] > windowDuration) {
        this.flowWindow.shift();
      }

      return this.getTelemetry(brakingCount, hardBrakingCount);
    }

    getTelemetry(brakingCount, hardBrakingCount) {
      const n = Math.max(1, this.vehicles.length);
      let sumV = 0;
      let bCount = typeof brakingCount === "number" ? brakingCount : 0;
      let hbCount = typeof hardBrakingCount === "number" ? hardBrakingCount : 0;

      for (const v of this.vehicles) {
        sumV += v.v;
        if (typeof brakingCount !== "number" && v.braking) bCount++;
        if (typeof hardBrakingCount !== "number" && v.hardBraking) hbCount++;
      }

      const avgSpeedKmh = (sumV / n) * 3.6;
      const freeFlowKmh = this.params.hizLimiti;
      const congestionPct = Math.max(
        0,
        Math.min(100, (1 - avgSpeedKmh / Math.max(20, freeFlowKmh * 0.92)) * 100)
      );

      // Instantaneous corridor throughput: density * speed (veh/hr) blended with loop passes
      const densityPerKm = this.vehicles.length / (CORRIDOR_LENGTH / 1000);
      const hydroFlow = densityPerKm * avgSpeedKmh;
      const windowSpan = Math.min(20, Math.max(4, this.simTime));
      const loopFlow = (this.flowWindow.length / windowSpan) * 3600;
      const throughput = this.simTime > 8 ? hydroFlow * 0.65 + loopFlow * 0.35 : hydroFlow;

      const avgBusSpeed =
        this.buses.length > 0
          ? (this.buses.reduce((acc, b) => acc + b.v, 0) / this.buses.length) * 3.6
          : 0;
      const totalWaiting = this.stations.reduce((acc, s) => acc + s.waiting, 0);

      return {
        simTime: this.simTime,
        avgSpeed: avgSpeedKmh,
        freeFlowSpeed: freeFlowKmh,
        congestion: congestionPct,
        throughput,
        brakingCount: bCount,
        hardBrakingCount: hbCount,
        brakingRate: (bCount / n) * 100,
        busCount: this.buses.length,
        avgBusSpeed,
        waitingPassengers: totalWaiting,
        boardedPassengers: this.boardedPassengers
      };
    }
  }

  SimLab.TrafficSimulation = TrafficSimulation;
})(typeof window !== "undefined" ? window : globalThis);
