// breathing.js -- the drive to breathe, and the steady state it settles into.
//
// Resting ventilation is almost all central CO2 drive. The carotid body adds
// little in fresh air. At altitude the central drive switches off (the blood
// is hypocapnic, below its threshold) and the carotid body carries breathing:
// its output is the hypoxic stimulus multiplied by the acid state of the
// blood. Alkaline blood holds the hypoxic response back; as the kidney lets
// bicarbonate go over days the brake lifts and the carotid gain itself climbs,
// so ventilation keeps rising for a week even as oxygen improves. That is
// ventilatory acclimatisation, and here it emerges rather than being drawn.

import { inspiredPO2 } from './atmosphere.js';
import { makeCurve } from './blood.js';
import { alveolarPO2, arterialPO2, R_REST, VCO2_REST, shuntForAge } from './lung.js';
import { bicarbonate, pHof } from './kidney.js';

// Central CO2 drive. Slope ~1.5 L/min/mmHg above an apnoeic threshold of
// ~36 mmHg at sea level. PUBLISHED range for the hypercapnic ventilatory
// response (1-3 L/min/mmHg) and threshold. The slope value is ASSUMED within
// range, calibrated so resting ventilation is ~6 L/min at PaCO2 40.
export const GC = 1.5;   // L/min/mmHg central CO2 gain
export const BC = 36;    // mmHg central (awake) apnoeic threshold

// Peripheral (carotid body) hypoxic drive. The carotid body fires along a
// rectangular hyperbola in arterial PO2 -- almost flat in fresh air, rising
// ever more steeply as PO2 falls. We use the classic Lloyd-Cunningham form
//   drive ~ ( 1/(PaO2 - Pc) - 1/(Pref - Pc) )
// so the drive is ~0 in normoxia and climbs sharply with hypoxia. Because it
// is convex, its slope (the loop gain) grows with altitude -- which is why
// periodic breathing worsens the higher you sleep, and why it emerges here
// rather than being imposed. PUBLISHED form (Lloyd & Cunningham 1963); the
// asymptote Pc and gain GP_HYP are ASSUMED, calibrated so the steady state
// matches measured PaCO2 and SaO2 across altitude (Rahn-Otis, OEII, Bird,
// Muza, REACH).
export const GP_HYP = 400;  // L/min * mmHg, peripheral hypoxic gain (un-acclim.)
export const PC_HYP = 15;   // mmHg, hyperbola asymptote (PaO2 of runaway drive)
export const PREF_HYP = 100; // mmHg, PO2 at which hypoxic drive is ~0

// Acid factor on the carotid output: alkaline blood (high pH) blunts the
// hypoxic response, acid blood sharpens it. acid = 1 - KPH*(pH - 7.4),
// clamped. PUBLISHED direction (the carotid body is an acid sensor); KPH and
// the clamp are ASSUMED, within the range that reproduces the blunting of the
// acute hypoxic response and its slow release over days.
export const KPH = 5.0;
export const ACID_FLOOR = 0.20;
export const ACID_CEIL = 1.6;

// Ventilatory acclimatisation: the carotid gain rises over days toward
// ~2.5x its starting value, with a time constant of ~4 days. PUBLISHED that
// the hypoxic ventilatory response grows over the first days-week at altitude
// (Forster, Dempsey, Huang). GACC and TAU are ASSUMED fits.
export const GACC = 1.5;        // extra gain multiple at full acclimatisation
export const TAU_VAH = 4.0;     // days

// Dead-space fraction and resting CO2 output set the alveolar ventilation
// equation PaCO2 = 863 * VCO2 / VA, VA = VE*(1-VD/VT). PUBLISHED constant 863
// (BTPS/STPD, 37 C). VD/VT ~0.3 resting is PUBLISHED typical; ASSUMED here.
export const VD_VT = 0.30;
export const K863 = 863;

// Sleep shifts the set point up and softens the gains a little.
// PUBLISHED direction: in NREM sleep the apnoeic threshold rises (higher CO2
// set point) and the wakefulness drive is lost. Magnitudes ASSUMED.
export const SLEEP_BC_RISE = 4;    // mmHg higher central threshold asleep
export const SLEEP_GAIN = 0.85;    // gains relative to awake

export function gpOfDay(day) {
  return GP_HYP * (1 + GACC * (1 - Math.exp(-Math.max(0, day) / TAU_VAH)));
}

export function acidFactor(pH) {
  return Math.min(ACID_CEIL, Math.max(ACID_FLOOR, 1 - KPH * (pH - 7.4)));
}

// Slope of the carotid hyperbola, d(hypoxicDrive)/d(PaO2), magnitude.
export function hypoxicSlope(pao2) {
  const p = Math.max(PC_HYP + 3, pao2);
  return 1 / ((p - PC_HYP) * (p - PC_HYP));
}

// Hypoxic drive from arterial PO2 (the carotid hyperbola), >= 0.
export function hypoxicDrive(pao2) {
  const p = Math.max(PC_HYP + 3, pao2); // keep the hyperbola finite near Pc
  return Math.max(0, 1 / (p - PC_HYP) - 1 / (PREF_HYP - PC_HYP));
}

// A rest/ceiling to minute ventilation. No one sustains more than ~55 L/min at
// rest; without it the hyperbola would spike absurdly during an apnoea's
// oxygen crash. PUBLISHED order of magnitude; ASSUMED value.
export const VE_MAX = 55; // L/min

// Softened threshold so there is no hard kink at the operating point (a kink
// there makes the night loop flap spuriously). softplus with a 1.5 mmHg knee.
function softAbove(x, knee = 1.5) {
  if (x > 8 * knee) return x;
  return knee * Math.log1p(Math.exp(x / knee));
}

// Minute ventilation (L/min) from the current blood gases. Exposed so the
// night model can call the very same controller through its delay line.
// Central drive is pure CO2; peripheral drive is the hypoxic hyperbola times
// the acid factor (so alkaline blood holds it back).
export function ventilation(pao2, paco2, pH, who = {}, day = 0, asleep = false) {
  const hvr = who.hvr ?? 1;         // person's hypoxic sensitivity multiple
  const hcvr = who.hcvr ?? 1;       // person's CO2 sensitivity multiple
  const drive = who.drive ?? 1;     // overall multiplier (legacy field)
  const bc = BC + (asleep ? SLEEP_BC_RISE : 0);
  const sgain = asleep ? SLEEP_GAIN : 1;
  const gc = GC * hcvr * drive * sgain;
  const gp = gpOfDay(day) * hvr * drive * sgain;
  const central = gc * softAbove(paco2 - bc);
  const peripheral = gp * hypoxicDrive(pao2) * acidFactor(pH);
  return Math.min(VE_MAX, central + peripheral);
}

// Drive asleep, for the night loop. The central chemoreceptors are slow
// (brain-tissue CO2 changes over minutes), so they read a slowly averaged
// PaCO2 and give a stable background; only the fast carotid body reads the
// delayed instantaneous blood and can drive the oscillation. This split is
// why a low-altitude sleeper, whose breathing is mostly central, is steady,
// while a high sleeper, running on carotid drive, breaks into periodic
// breathing. PUBLISHED separation of central (slow) and peripheral (fast)
// chemoreflex dynamics; the time constant lives in night.js.
export function nightDrive(pao2Del, paco2Del, paco2Slow, pHDel, who = {}, day = 0, gainMod = 1) {
  const hvr = who.hvr ?? 1, hcvr = who.hcvr ?? 1, drive = who.drive ?? 1;
  const bc = BC + SLEEP_BC_RISE;
  const gc = GC * hcvr * drive * SLEEP_GAIN;
  const gp = gpOfDay(day) * hvr * drive * SLEEP_GAIN * gainMod;
  const central = gc * softAbove(paco2Slow - bc);
  const peripheral = gp * hypoxicDrive(pao2Del) * acidFactor(pHDel);
  return Math.min(VE_MAX, central + peripheral);
}

// Person defaults: a healthy adult. Every field has a default; `spread` gives
// the between-people SD that crowd() samples from. Spreads come from the
// measured scatter of the hypoxic and CO2 responses and the A-a gap (see
// crowd.js and MODEL.md). The legacy fields name/drive/spread are kept so
// page code written against the stub still runs.
export function person(overrides = {}) {
  const base = {
    name: 'you',
    sex: 'M',
    age: 35,
    hb0: null,            // filled from sex below if null
    hct0: null,
    hvr: 1,               // hypoxic ventilatory response, multiple of typical
    hcvr: 1,              // CO2 response, multiple of typical
    shunt: null,          // venous admixture fraction; from age if null
    vo2: 0.25,            // resting O2 uptake, L/min
    vco2: 0.20,           // resting CO2 output, L/min (RQ ~0.8)
    homeAlt: 0,           // altitude of permanent residence, m
    acetazolamide: false,
    drive: 1,             // legacy overall drive multiplier
    spread: 0,            // legacy
  };
  const p = { ...base, ...overrides };
  if (p.hb0 == null) p.hb0 = p.sex === 'F' ? 13.2 : 14.8;
  if (p.hct0 == null) p.hct0 = p.sex === 'F' ? 0.40 : 0.45;
  if (p.shunt == null) p.shunt = shuntForAge(p.age);
  return p;
}

// The coupled steady state at an altitude, on a given acclimatisation day.
// Solves the fixed point: ventilation sets PaCO2, which with the kidney sets
// pH, which with the lung sets PaO2 and SaO2, which set ventilation.
// Returns the full arterial picture a clinician would read.
export function steadyState(altM, day, who = person(), {
  asleep = false, hb = null, homeHCO3 = 24.5, basePaCO2 = 40,
} = {}) {
  const pio2 = inspiredPO2(altM);
  const Hb = hb ?? who._hb ?? 14.8;
  const vco2 = who.vco2 ?? VCO2_REST;

  // At a candidate PaCO2, return the gap between the ventilation the
  // controller commands and the ventilation needed to hold that PaCO2.
  // The commanded VE rises with PaCO2 (central) and with the hypoxia a high
  // PaCO2 brings (peripheral); the required VE falls with PaCO2. So the gap
  // is monotonic increasing and has a single root: bisect for it.
  const state = (paco2) => {
    const hco3 = bicarbonate(paco2, day, {
      homeHCO3, basePaCO2, acetazolamide: who.acetazolamide,
    });
    const pH = pHof(hco3, paco2);
    const curve = makeCurve({ pH, hb: Hb });
    const pAlv = alveolarPO2(pio2, paco2, R_REST);
    const art = arterialPO2(pAlv, { pH, hb: Hb, shunt: who.shunt, vo2: who.vo2, curve });
    const sao2 = 100 * curve.sat(art.pao2);
    const veCmd = ventilation(art.pao2, paco2, pH, who, day, asleep);
    const veReq = K863 * vco2 / ((1 - VD_VT) * paco2);
    return { hco3, pH, pAlv, pao2: art.pao2, cao2: art.cao2, sao2, veCmd, veReq };
  };

  let lo = 5, hi = 60;
  for (let i = 0; i < 24; i++) {
    const mid = 0.5 * (lo + hi);
    const sm = state(mid);
    // veCmd > veReq: over-ventilating this PaCO2, true PaCO2 is lower -> hi=mid
    if (sm.veCmd - sm.veReq > 0) hi = mid; else lo = mid;
  }
  const paco2 = 0.5 * (lo + hi);
  const s = state(paco2);
  return {
    alt: altM, day, PB: pio2 / 0.2095 + 47, PIO2: pio2, PAO2: s.pAlv,
    PaO2: s.pao2, PaCO2: paco2, SaO2: s.sao2, pH: s.pH, HCO3: s.hco3,
    VE: s.veCmd, CaO2: s.cao2, Hb,
  };
}

// The acclimatised resting baseline for someone who lives at `homeAlt`.
// Used so a highlander arrives on the trip already part-way adapted.
export function homeBaseline(who) {
  if (!who.homeAlt || who.homeAlt < 1200) {
    return { homeHCO3: 24.5, basePaCO2: 40 };
  }
  const Hb = who._hb ?? 14.8;
  const s = steadyState(who.homeAlt, 60, who, {
    hb: Hb, homeHCO3: 24.5, basePaCO2: 40,
  });
  return { homeHCO3: s.HCO3, basePaCO2: s.PaCO2 };
}
