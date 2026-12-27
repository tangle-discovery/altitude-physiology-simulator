// kidney.js -- acid-base and the slow renal fix of the alkaline blood.
// At altitude you blow off CO2, so the blood turns alkaline. Over days the
// kidney dumps bicarbonate and the pH drifts back toward normal -- but never
// all the way, and less completely the higher you go.

// Normal arterial values at sea level. PUBLISHED textbook values.
export const PACO2_SL = 40;   // mmHg
export const HCO3_SL = 24.5;  // mmol/L
export const PK = 6.1;        // Henderson-Hasselbalch pK' of the CO2 system
export const CO2_SOL = 0.03;  // mmol/L/mmHg plasma CO2 solubility

// Henderson-Hasselbalch: pH = pK + log10( HCO3 / (0.03 * PaCO2) ). PUBLISHED.
export function pHof(hco3, paco2) {
  return PK + Math.log10(hco3 / (CO2_SOL * paco2));
}

// Renal compensation of a chronic respiratory alkalosis.
// Bicarbonate falls in proportion to the fall in PaCO2:
//   HCO3 = HCO3_base + k(day) * (PaCO2 - PaCO2_base)
// with a compensation slope k that climbs from the acute to the chronic value
// over days:
//   k(day) = k_acute + (k_chronic - k_acute) * (1 - exp(-day / TAU))
//
// Acute slope 0.20 mmol/L per mmHg (cellular buffering, ~2 per 10 mmHg) and
// chronic slope ~0.50 (renal, ~4-5 per 10 mmHg) are the PUBLISHED expected-
// compensation rules for respiratory alkalosis (e.g. Narins & Emmett 1980).
// TAU ~ 3 days is ASSUMED from the measured fall of HCO3 at 3100-4330 m
// (Dempsey 1974; Steele/REACH 2020), where HCO3 is near its new plateau by
// about a week. Because k < 1 the compensation is always incomplete, so the
// blood stays alkaline -- and more so the larger the fall in PaCO2, i.e. the
// higher the altitude. That matches the rising pH from ~7.44 at moderate
// altitude to ~7.5-7.56 near the summit (OEII, Grocott, West).
export const K_ACUTE = 0.20;
export const K_CHRONIC = 0.50;
export const TAU_HCO3 = 3.0; // days

export function compSlope(day) {
  const d = Math.max(0, day);
  return K_ACUTE + (K_CHRONIC - K_ACUTE) * (1 - Math.exp(-d / TAU_HCO3));
}

// Acetazolamide: a carbonic-anhydrase inhibitor. It blocks bicarbonate
// reabsorption in the proximal tubule, so the kidney wastes HCO3 and the
// blood is pushed toward a mild metabolic acidosis. That extra acid drives
// breathing harder, which is exactly how the drug speeds acclimatisation.
// We model it honestly as an extra fall in baseline bicarbonate, ~ -4 mmol/L
// at a standard prophylactic dose. PUBLISHED mechanism (Swenson 1998);
// the magnitude is ASSUMED (dose not exposed to the reader).
export const ACETAZOLAMIDE_HCO3 = -4.0; // mmol/L

// Bicarbonate given the current PaCO2, the day of exposure, home baseline and
// any drug. homeHCO3 lets a highland resident start already compensated.
export function bicarbonate(paco2, day, {
  homeHCO3 = HCO3_SL, basePaCO2 = PACO2_SL, acetazolamide = false,
} = {}) {
  let hco3 = homeHCO3 + compSlope(day) * (paco2 - basePaCO2);
  if (acetazolamide) hco3 += ACETAZOLAMIDE_HCO3;
  return Math.max(4, hco3);
}
