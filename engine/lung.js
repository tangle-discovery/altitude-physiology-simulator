// lung.js -- alveolar gas, then the fall from alveolar to arterial PO2.
// The alveolar-to-arterial gap has two computed parts:
//   1. venous admixture (a small shunt + low-V/Q regions), and
//   2. a diffusion limit (incomplete alveolar-capillary equilibration) that
//      stays tiny at sea level and grows high up, as West found on Everest.

import { makeCurve } from './blood.js';

// Respiratory exchange ratio at rest, R = VCO2/VO2 ~ 0.82. PUBLISHED resting
// value (mixed diet). ASSUMED constant; it rises transiently during fast
// ascent but returns toward the metabolic RQ at steady state.
export const R_REST = 0.82;

// Resting whole-body oxygen uptake and CO2 output (STPD), litres/min.
// VO2 ~ 0.25, VCO2 ~ 0.20 for a resting adult. PUBLISHED typical values.
export const VO2_REST = 0.25;
export const VCO2_REST = 0.20;

// Resting cardiac output ~ 6 L/min. PUBLISHED typical value. Used for the
// Fick arterial-venous content difference and the diffusion number.
export const Q_REST = 6.0;

// Membrane diffusing capacity for O2, mL/min/mmHg. Resting DLO2 ~ 55-70.
// PUBLISHED order of magnitude (DLCO ~ 25-35, DLO2 ~ 1.23 x DLCO plus the
// membrane component). ASSUMED value 60, tuned later within this range.
export const DLO2 = 60;

// Physiological venous admixture (shunt-equivalent) fraction at rest in a
// healthy young adult, ~0.02-0.03. PUBLISHED range. Age raises it (below).
export const SHUNT_YOUNG = 0.022;

// Alveolar gas equation, full form:
//   PAO2 = PIO2 - PACO2/R + PACO2 * FIO2 * (1-R)/R
// PUBLISHED (Riley; West).
export function alveolarPO2(pio2, paco2, R = R_REST, fio2 = 0.2095) {
  return pio2 - paco2 / R + paco2 * fio2 * (1 - R) / R;
}

// Arterial PO2 and saturation from alveolar PO2, by a computed venous
// admixture plus a diffusion deficit. Returns {pao2, cao2, pvo2}.
//
// Venous admixture (Berggren shunt equation, content form):
//   CaO2 = (1 - fs) * Cc' + fs * CvO2,  CvO2 = CaO2 - avDO2
// with Cc' the end-capillary content. Solving for CaO2:
//   CaO2 = Cc' - (fs/(1-fs)) * avDO2
// where avDO2 (mL/dL) = 100 * VO2 / Q  (the Fick difference).
//
// Diffusion deficit (Piiper-Scheid single-compartment linearisation):
//   (PAO2 - Pc') = (PAO2 - PvO2) * exp(-DLO2 / (beta * Q))
// beta = chord slope of the O2 content curve between venous and alveolar PO2
// (mL/dL/mmHg). beta is small at sea level (flat upper curve) so the deficit
// vanishes; beta is large on the steep part at altitude, so the deficit grows.
// This is why a diffusion limit emerges only high up. PUBLISHED method.
export function arterialPO2(pao2, {
  pH = 7.4, tempC = 37, p50Std, hb = 14.6,
  shunt = SHUNT_YOUNG, vo2 = VO2_REST, q = Q_REST, dlo2 = DLO2, curve = null,
} = {}) {
  const c = curve || makeCurve({ pH, tempC, p50Std, hb });
  const avDO2 = 100 * vo2 / q;            // mL/dL Fick difference
  const Qdl = q * 10;                     // dL/min
  const ccAlv = c.content(pao2);
  let pvo2 = 30;                          // start guess for mixed venous PO2
  let cao2 = ccAlv;
  for (let i = 0; i < 5; i++) {
    const cvO2 = Math.max(0, cao2 - avDO2);
    const pv = c.po2ForContent(cvO2);
    // diffusion: effective content slope between venous and alveolar PO2
    const dP = Math.max(1e-6, pao2 - pv);
    const beta = (ccAlv - cvO2) / dP;     // mL/dL/mmHg
    const Nd = dlo2 / Math.max(1e-6, beta * Qdl);
    const pcEnd = pao2 - (pao2 - pv) * Math.exp(-Nd); // end-capillary PO2
    const ccEnd = c.content(pcEnd);
    // venous admixture
    const newCa = ccEnd - (shunt / (1 - shunt)) * avDO2;
    cao2 = 0.5 * cao2 + 0.5 * newCa;      // relax for stability
    pvo2 = pv;
  }
  const pao2arterial = c.po2ForContent(cao2);
  return { pao2: pao2arterial, cao2, pvo2 };
}

// Age effect on the venous-admixture term. Room-air A-a gradient rises with
// age; a common clinical rule is A-a ~ 2.5 + 0.21*age (mmHg) at sea level.
// We fold that into a larger shunt-equivalent with age. PUBLISHED rule
// (Mellemgaard 1966), translated to a shunt fraction (ASSUMED translation).
export function shuntForAge(age = 35, base = SHUNT_YOUNG) {
  return base + 0.0006 * Math.max(0, age - 30);
}
