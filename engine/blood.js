// blood.js -- the oxygen-haemoglobin dissociation curve and oxygen content.
// Severinghaus standard curve, shifted for pH (Bohr), temperature and 2,3-DPG,
// then oxygen content from saturation and the dissolved term.

// Standard half-saturation tension of adult haemoglobin at pH 7.40, 37 C,
// PCO2 40 mmHg, normal 2,3-DPG. P50 = 26.8 mmHg. PUBLISHED (Severinghaus).
// (The Severinghaus polynomial itself has its 50% point at 26.86 mmHg; we
// scale the PO2 axis to any desired P50, see `saturation`.)
export const P50_STD = 26.86; // mmHg, the P50 built into the equation below

// Oxygen-carrying capacity of haemoglobin, Huefner's number, 1.34 mL O2 per
// gram of Hb. PUBLISHED (in-vivo value; the theoretical maximum is 1.39, the
// measured in-vivo figure is 1.34-1.36). ASSUMED choice of 1.34.
export const HUFNER = 1.34; // mL O2 / g Hb

// Solubility of oxygen in plasma, 0.003 mL O2 per dL per mmHg. PUBLISHED.
export const O2_SOLUBILITY = 0.003; // mL/dL/mmHg

// --- Severinghaus 1979 standard dissociation curve -------------------------
// SO2 = 1 / ( 23400 / (P^3 + 150 P) + 1 ),  P in mmHg.
// PUBLISHED: Severinghaus JW, "Simple accurate equations for human blood O2
// dissociation computations", J Appl Physiol 1979;46(3):599-602.
function severinghaus(p) {
  if (p <= 0) return 0;
  return 1 / (23400 / (p * p * p + 150 * p) + 1);
}

// Bohr / temperature / DPG shift of P50.
// We move the curve by scaling the PO2 axis by (P50_STD / P50eff): a right
// shift (higher P50) is the same curve read at a proportionally lower PO2.
// This "equivalent standard PO2" method is the one Severinghaus used for
// in-vivo corrections. PUBLISHED method; the coefficients:
//   d(log10 P50)/d(pH)   = -0.48  per pH unit (fixed-acid Bohr effect)   PUBLISHED
//   d(log10 P50)/d(T)    = +0.024 per deg C                               PUBLISHED
//   2,3-DPG raises the *standard* (pH 7.4) P50; we carry it as p50Std so a
//   caller can raise it with acclimatisation (DPG climbs over days at
//   altitude, Lenfant 1968). ASSUMED linear carry; see kidney/night callers.
export function p50(pH = 7.4, tempC = 37, p50Std = P50_STD) {
  const logShift = -0.48 * (pH - 7.4) + 0.024 * (tempC - 37);
  return p50Std * Math.pow(10, logShift);
}

// Fractional O2 saturation (0..1) of haemoglobin at a given PO2 and conditions.
export function satFrac(po2, { pH = 7.4, tempC = 37, p50Std = P50_STD } = {}) {
  const P50 = p50(pH, tempC, p50Std);
  const pStd = po2 * (P50_STD / P50); // read the standard curve at equivalent PO2
  return severinghaus(pStd);
}

// A dissociation curve with the pH/temp/DPG shift baked in once, so hot loops
// (the lung's venous-admixture solve, the night integrator) avoid repeating
// the pow() in p50. Returns fast closures that share one precomputed scale.
export function makeCurve({ pH = 7.4, tempC = 37, p50Std = P50_STD, hb = 14.6 } = {}) {
  const P50 = p50(pH, tempC, p50Std);
  const scale = P50_STD / P50;
  const sat = (po2) => (po2 <= 0 ? 0 : severinghaus(po2 * scale));
  const content = (po2) => HUFNER * hb * sat(po2) + O2_SOLUBILITY * po2;
  const po2ForContent = (c) => {
    let lo = 0, hi = 700;
    for (let i = 0; i < 20; i++) {
      const mid = 0.5 * (lo + hi);
      if (content(mid) < c) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  };
  return { sat, content, po2ForContent, P50, hb };
}

// Saturation as a percentage (what a clinician and a finger probe report).
export function saturation(po2, opts) {
  return 100 * satFrac(po2, opts);
}

// Oxygen content of blood, mL O2 per dL. CaO2 = 1.34 * Hb * SO2 + 0.003 * PO2.
// PUBLISHED relation. Hb in g/dL.
export function o2content(po2, hb = 14.6, opts) {
  return HUFNER * hb * satFrac(po2, opts) + O2_SOLUBILITY * po2;
}

// Invert content -> PO2 by bisection (robust, cheap, ~25 iterations).
// Used by the lung's venous-admixture calculation.
export function po2ForContent(content, hb = 14.6, opts) {
  let lo = 0, hi = 800;
  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (lo + hi);
    if (o2content(mid, hb, opts) < content) lo = mid; else hi = mid;
  }
  return 0.5 * (lo + hi);
}
