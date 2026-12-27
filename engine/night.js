// night.js -- periodic breathing as an EMERGENT property of a delayed loop.
//
// Nobody draws the pauses here. We integrate the alveolar gas stores while a
// controller breathes according to blood gases it sees a few seconds late,
// because that is how long blood takes to travel from the lung to the carotid
// body (Khoo 1982). At sea level the loop is stable and breathing is regular.
// At altitude the hypoxic gain is high and the oxygen store sits on the steep
// part of the dissociation curve, so the loop gain climbs past one, the fixed
// point goes unstable, and ventilation breaks into a waxing-and-waning rhythm
// with central pauses. The cycle length falls out of the delay and the gas
// stores; we never set it.

import { inspiredPO2 } from './atmosphere.js';
import { makeCurve } from './blood.js';
import { pHof } from './kidney.js';
import {
  nightDrive, VD_VT, K863, person, steadyState, homeBaseline,
  gpOfDay, acidFactor, hypoxicDrive, hypoxicSlope, SLEEP_GAIN, KPH,
} from './breathing.js';
import { VCO2_REST, VO2_REST } from './lung.js';

// Khoo-style loop gain of the sleeping control loop at its operating point.
// The product of how hard ventilation reacts to a change in blood gas
// (controller gain) and how much the blood gas moves per change in ventilation
// (plant gain), summed over the O2 and CO2 pathways. When it passes a critical
// value the fixed point is unstable and breathing oscillates. It climbs with
// altitude because both the hypoxic controller slope and the plant gain grow
// on the steep part of the curves -- so this one number carries why periodic
// breathing worsens with height. PUBLISHED concept (Khoo 1982); the DC
// linearisation is ours. Returns {LG, cycle}.
export function loopGain(eup, who, day, Pd = CIRC_DELAY, vlo2 = VL_O2, vlco2 = VL_CO2) {
  const vo2 = who.vo2 ?? VO2_REST, vco2 = who.vco2 ?? VCO2_REST;
  const hvr = who.hvr ?? 1, drive = who.drive ?? 1;
  const gp = gpOfDay(day) * hvr * drive * SLEEP_GAIN;
  const acid = acidFactor(eup.pH);
  const VA = Math.max(0.5, eup.VE * (1 - VD_VT));
  // controller slopes
  const dVE_dPO2 = gp * acid * hypoxicSlope(eup.PaO2);
  const dVE_dPCO2 = gp * hypoxicDrive(eup.PaO2) * KPH / (Math.LN10 * eup.PaCO2);
  // plant slopes (how alveolar gas moves per L/min of ventilation)
  const dPO2_dVE = K863 * vo2 * (1 - VD_VT) / (VA * VA);
  const dPCO2_dVE = K863 * vco2 * (1 - VD_VT) / (VA * VA);
  const LG = dVE_dPO2 * dPO2_dVE + dVE_dPCO2 * dPCO2_dVE;
  // resonant period from the delay and the two store time constants
  const To2 = vlo2 / VA * 60, Tco2 = vlco2 / VA * 60; // s
  let lo = 0.05, hi = 0.7;
  for (let i = 0; i < 40; i++) {
    const w = 0.5 * (lo + hi);
    const phase = w * Pd + Math.atan(w * To2) + Math.atan(w * Tco2);
    if (phase > Math.PI) hi = w; else lo = w;
  }
  const w = 0.5 * (lo + hi);
  return { LG, cycle: 2 * Math.PI / w };
}

// Lung gas stores that take part in the fast oscillation. Smaller than the
// whole functional residual capacity (~2.5 L) because mixing is incomplete on
// a breath-to-breath timescale; a smaller, faster O2 store is what lets the
// loop oscillate at altitude. VlO2 ASSUMED (effective); VlCO2 a little larger
// (lung plus fast-exchanging stores), also ASSUMED.
export const VL_O2 = 1.5;   // L, effective alveolar O2 store
export const VL_CO2 = 1.9;  // L, effective alveolar CO2 store

// Lung-to-carotid-body circulation delay. PUBLISHED lung-to-chemoreceptor
// transport time is ~6-10 s at rest; we take 7 s. It is this delay that
// sets the oscillation period and, with the loop gain, decides stability; a
// failing heart lengthens it and gives the long 60 s Cheyne-Stokes cycle, a
// detail we do not model here. Value within range, ASSUMED.
export const CIRC_DELAY = 7.0; // s

// The finger pulse-oximeter shows saturation late and smoothed: blood takes
// time to reach the finger and the device averages several beats. ~12 s delay
// then a ~6 s smoothing. PUBLISHED that probe lag is 10-35 s by site; ASSUMED.
export const PROBE_DELAY = 12.0; // s
export const PROBE_SMOOTH = 6.0; // s

// The respiratory rhythm stops (a central apnoea) when PaCO2 falls more than
// CO2_RESERVE below the sleeping eupnoeic value, or the drive falls below
// VE_APNEA. The CO2 reserve is the room between eupnoeic PaCO2 and the apnoeic
// threshold; it is PUBLISHED that this reserve narrows at altitude (the reason
// pauses appear). ~3.5 mmHg at the sleeping set point; ASSUMED value, tuned to
// the apnoea counts at 1600-3800 m (Latshang, Kohler, Bird).
export const CO2_RESERVE = 1.5; // mmHg
export const VE_APNEA = 1.2;    // L/min

// Sleep is not one state: periodic breathing comes and goes as sleep lightens
// and deepens over the night. We modulate the carotid loop gain with two slow
// incommensurate cycles so the loop drifts in and out of instability. Near its
// altitude threshold this makes pauses intermittent (so the stop-rate rises
// smoothly from ~2500 m rather than switching on); high up the loop is
// unstable throughout. PUBLISHED that periodic breathing varies with sleep
// stage; the modulation depth and periods are ASSUMED.
export const STATE_DEPTH = 0.1;  // +/- fraction of carotid gain within a bout
export const STATE_T1 = 150;     // s
export const STATE_T2 = 92;      // s
export const STATE_BOUT = 210;   // s, length of one sleep-depth cycle
// Carotid gain is higher in the lighter sleep of a periodic-breathing bout;
// this elevation is what tips the loop into oscillation during the bout. ~1.5x
// the stable-sleep gain. PUBLISHED direction (light NREM favours periodic
// breathing); value ASSUMED.
export const GAIN_BOUT = 1.5;

// Mapping from the loop gain to the FRACTION of the night spent in periodic
// breathing. The loop is never cleanly on or off all night: sleep lightens
// and deepens, so the share of the night that oscillates grows smoothly as
// the loop gain passes its critical value. We use a logistic in the loop gain
//   periodicFraction = 1 / (1 + exp(-(LG - LGC)/LGW))
// LGC is the loop gain at which about half the night is periodic; LGW sets how
// fast the share climbs. PUBLISHED idea (periodic breathing tracks loop gain
// and sleep stage); LGC/LGW are ASSUMED, calibrated to the stop-rate by
// altitude (Latshang 2590 m, Kohler 3450 m, Bird 3800 m, Nussbaumer 4559 m).
export const LGC = 5.0;
export const LGW = 0.62;
// Acclimatisation eases periodic breathing a little over successive nights at
// one height: LGC drifts up ~0.12 per night (to 8 nights). ASSUMED, in the
// direction Bloch 2010 saw (sleep steadier on the second stay).
export const DAY_EASE = 0.12;

// Time constant of the central (brain-tissue CO2) drive. ~60 s: much slower
// than a 20-30 s cycle, so the central background does not feed the
// oscillation (the fast carotid body does); it still tracks a sustained
// drift. PUBLISHED that central chemoreception is slow; value ASSUMED.
export const CENTRAL_TAU = 60.0; // s

// Breathing frequency during the ventilatory phase, ~0.25 Hz (15/min). Only
// shapes the drawn waveform; the slow periodic rhythm is emergent, not this.
const FB = 0.25; // Hz

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Core integrator. Returns time series plus the emergent metrics.
// `night` carries what a Night summary holds; we re-derive the sleeping
// operating point from alt/day/who so breathe() is self-contained.
export function simulateNight(night, seconds = 300, { dt = 0.1, seed = 1, warmup = 60, doAnalyse = true, params = null, alwaysBout = false, eup: eupIn = null } = {}) {
  const P = {
    CO2_RESERVE, VE_APNEA, CIRC_DELAY, PROBE_DELAY, PROBE_SMOOTH, CENTRAL_TAU,
    VL_O2, VL_CO2, STATE_DEPTH, STATE_T1, STATE_T2, ...(params || {}),
  };
  const who = night.who || person();
  const alt = night.alt;
  const day = night.day ?? 0;
  const Hb = night.Hb ?? who._hb ?? 14.8;
  const base = night._base || homeBaseline(who);
  const pio2 = inspiredPO2(alt);

  // sleeping eupnoeic operating point (sets HCO3 for the night and the
  // apnoea threshold). HCO3 is treated as fixed across the night. simulateTrip
  // computes this once and passes it in; breathe()/weave() leave it null so
  // the night stays self-contained.
  const eup = eupIn || steadyState(alt, day, who, { asleep: true, hb: Hb, ...base });
  const hco3 = eup.HCO3;
  const tApnea = eup.PaCO2 - P.CO2_RESERVE;

  // loop gain -> fraction of the night in periodic breathing (smooth, rising
  // with altitude). The ODE runs its real delayed loop only during that share
  // of the night (the lighter-sleep bouts); the rest is regular breathing. So
  // the drawn pauses and the stop-rate rise together and agree.
  const lg = loopGain(eup, who, day, P.CIRC_DELAY, P.VL_O2, P.VL_CO2);
  const lgc = LGC + DAY_EASE * Math.min(8, Math.max(0, day - 1));
  const pPeriodic = 1 / (1 + Math.exp(-(lg.LG - lgc) / LGW));

  const rnd = mulberry32(seed);
  const totalT = warmup + seconds;
  const steps = Math.round(totalT / dt);
  const nOut = Math.round(seconds / dt);
  const perMin = dt / 60;

  // delay buffers
  const dCirc = Math.max(1, Math.round(P.CIRC_DELAY / dt));
  const dProbe = Math.max(1, Math.round(P.PROBE_DELAY / dt));
  const histLen = Math.max(dCirc, dProbe) + 2;
  const hPACO2 = new Float32Array(histLen);
  const hPAO2 = new Float32Array(histLen);
  const hSa = new Float32Array(histLen);
  hPACO2.fill(eup.PaCO2); hPAO2.fill(eup.PAO2); hSa.fill(eup.SaO2);

  const vol = new Float32Array(nOut);
  const flow = new Float32Array(nOut);
  const spo2 = new Float32Array(nOut);
  const paco2Out = new Float32Array(nOut);
  const vaSeries = new Float32Array(nOut);
  const sao2True = new Float32Array(nOut);

  // one dissociation curve at the night's steady pH, reused every step. The
  // Bohr shift from the small PaCO2 swing within a cycle is second order for
  // SaO2, so we hold the curve fixed and keep the inner loop free of pow().
  const curve = makeCurve({ pH: pHof(hco3, eup.PaCO2), hb: Hb });
  const vco2 = who.vco2 ?? VCO2_REST, vo2 = who.vo2 ?? VO2_REST;

  let PACO2 = eup.PaCO2, PAO2 = eup.PAO2;
  let paco2Slow = eup.PaCO2;          // slow central-chemoreceptor signal
  const aCentral = dt / (P.CENTRAL_TAU + dt);
  const sp1 = rnd() * 2 * Math.PI, sp2 = rnd() * 2 * Math.PI; // sleep-state phases
  const boutPhase = rnd();                                    // where in the bout we start
  let breathPhase = rnd() * Math.PI * 2;
  let spShow = eup.SaO2; // smoothed probe reading
  let hi = 0;

  for (let i = 0; i < steps; i++) {
    const idxC = (hi - dCirc + histLen) % histLen;
    const idxP = (hi - dProbe + histLen) % histLen;
    const paco2Del = hPACO2[idxC];
    const pao2Del = hPAO2[idxC];

    // sleep-depth bout: periodic breathing runs during the lighter-sleep share
    // of each ~STATE_BOUT cycle, sized to the loop-gain fraction pPeriodic.
    // (For the night summary we force the bout on and scale the rate by
    // pPeriodic afterwards, so the measurement is clean.)
    const tsec = i * dt;
    const inBout = alwaysBout || (((tsec / STATE_BOUT + boutPhase) % 1) < pPeriodic);
    const gainMod = GAIN_BOUT * (1 + P.STATE_DEPTH * Math.sin(2 * Math.PI * tsec / P.STATE_T1 + sp1));

    // central reads the slow mean, carotid reads the delayed instantaneous
    // blood. The rhythm stops (a central pause) when PaCO2 drops below the
    // apnoea threshold or the drive collapses -- both emerge from the loop.
    // Outside the periodic bout the sleeper breathes regularly around eupnoea.
    let ve;
    if (inBout) {
      const veCmd = nightDrive(pao2Del, paco2Del, paco2Slow, pHof(hco3, paco2Del), who, day, gainMod);
      ve = (paco2Del < tApnea || veCmd < P.VE_APNEA) ? 0 : veCmd;
    } else {
      ve = eup.VE; // steady regular breathing in deeper sleep
    }
    const va = ve * (1 - VD_VT);

    // alveolar gas stores (per-second rates)
    const dCO2 = (K863 * vco2 - va * PACO2) / P.VL_CO2;
    const dO2 = (va * (pio2 - PAO2) - K863 * vo2) / P.VL_O2;
    PACO2 += dCO2 * perMin;
    PAO2 += dO2 * perMin;
    PACO2 = Math.max(5, PACO2);
    PAO2 = Math.max(10, Math.min(pio2, PAO2));
    paco2Slow += aCentral * (PACO2 - paco2Slow); // slow central signal

    const saNow = 100 * curve.sat(PAO2);

    // push history
    hi = (hi + 1) % histLen;
    hPACO2[hi] = PACO2; hPAO2[hi] = PAO2; hSa[hi] = saNow;

    // probe shows delayed, smoothed saturation
    const saProbe = hSa[idxP];
    const alpha = dt / (P.PROBE_SMOOTH + dt);
    spShow += alpha * (saProbe - spShow);

    // breathing waveform: tidal volume from the ventilation command
    if (ve > 0.1) {
      breathPhase += 2 * Math.PI * FB * dt;
    }
    const tidal = ve / (FB * 60); // L per breath to realise this minute volume
    const v = tidal * 0.5 * (1 - Math.cos(breathPhase));

    if (i >= steps - nOut) {
      const k = i - (steps - nOut);
      vol[k] = v;
      flow[k] = k ? (v - vol[k - 1]) / dt : 0;
      spo2[k] = spShow;
      paco2Out[k] = PACO2;
      vaSeries[k] = va;
      sao2True[k] = saNow;
    }
  }

  const metrics = doAnalyse ? analyse(vaSeries, spo2, dt, eup, pPeriodic) : null;
  return { dt, n: nOut, vol, flow, spo2, paco2: paco2Out, va: vaSeries, sao2: sao2True, eup, metrics, pPeriodic };
}

// Pull the emergent numbers out of the traces. The trace is measured with the
// periodic bout forced on, so it shows the pauses an oscillating stretch has;
// we then scale the stop-rate and blend the oxygen by pPeriodic, the share of
// the whole night that is periodic (from the loop gain). That keeps the night
// summary in step with breathe(), whose pauses occupy the same share.
function analyse(va, spo2, dt, eup, pPeriodic) {
  const n = va.length;
  // apnoea/hypopnoea events: ventilation below 50% of its mean (a hypopnoea)
  // or ~0 (an apnoea) for >= 5 s, the 5-10 s event rule of the tuned sleep
  // studies (Bloch, Kohler, Latshang).
  let mean = 0; for (let i = 0; i < n; i++) mean += va[i]; mean /= n || 1;
  const thresh = 0.5 * mean;
  let events = 0, inEvent = false, evLen = 0;
  for (let i = 0; i < n; i++) {
    if (va[i] < thresh) { inEvent = true; evLen += dt; }
    else { if (inEvent && evLen >= 5) events++; inEvent = false; evLen = 0; }
  }
  if (inEvent && evLen >= 5) events++;
  const rateOn = (n * dt) > 0 ? events / ((n * dt) / 3600) : 0; // events/h while oscillating
  const cycle = dominantPeriod(va, dt, 10, 70);

  const stopsPerHour = pPeriodic * rateOn;      // over the whole night
  const pctPeriodic = 100 * pPeriodic;

  // oxygen: during periodic stretches the probe dips; between them it sits at
  // the eupnoeic value. Night mean is the blend; the low is the event nadir.
  const sorted = Array.from(spo2).sort((a, b) => a - b);
  const meanOn = sorted.reduce((a, b) => a + b, 0) / (n || 1);
  const nadir = sorted[Math.max(0, Math.floor(0.02 * n))];
  const spo2Mean = pPeriodic * meanOn + (1 - pPeriodic) * eup.SaO2;
  const spo2Low = pPeriodic > 0.03 ? nadir : eup.SaO2 - 1;
  return { stopsPerHour, cycle: pPeriodic > 0.03 ? cycle : 0, pctPeriodic, spo2Mean, spo2Low };
}

// Autocorrelation peak within [minP,maxP] seconds -> dominant period (s).
// The cycle is 20-40 s, so we first decimate the trace to ~1 s resolution
// before correlating; that keeps the period to the nearest second (far finer
// than the data's own spread) while making this O(samples x lags) search
// cheap enough to run for every night of the trip.
function dominantPeriod(x, dt, minP, maxP) {
  const nRaw = x.length;
  const stride = Math.max(1, Math.round(1.0 / dt)); // decimate to ~1 s
  const dd = dt * stride;
  const n = Math.floor(nRaw / stride);
  if (n < 4) return 0;
  const xs = new Float64Array(n);
  for (let k = 0; k < n; k++) xs[k] = x[k * stride];
  let mean = 0; for (let i = 0; i < n; i++) mean += xs[i]; mean /= n;
  let varsum = 0; for (let i = 0; i < n; i++) { const d = xs[i] - mean; varsum += d * d; }
  if (varsum < 1e-9) return 0; // flat: no oscillation (stable breathing)
  const lagMin = Math.max(1, Math.round(minP / dd)), lagMax = Math.min(n - 1, Math.round(maxP / dd));
  let bestLag = 0, best = -Infinity;
  for (let lag = lagMin; lag <= lagMax; lag++) {
    let s = 0;
    for (let i = 0; i + lag < n; i++) s += (xs[i] - mean) * (xs[i + lag] - mean);
    s /= varsum;
    if (s > best) { best = s; bestLag = lag; }
  }
  // require a real peak, else call it stable
  if (best < 0.15) return 0;
  return bestLag * dd;
}
