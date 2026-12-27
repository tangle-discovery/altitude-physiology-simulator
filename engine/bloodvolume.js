// bloodvolume.js -- the blood thickens at altitude in two stages.
// First the plasma shrinks over days, so the same red cells are packed into
// less fluid and haemoglobin concentration climbs at once. Then, over weeks,
// the marrow makes new red cells and the red-cell mass itself grows.

// Sea-level haematocrit (red-cell fraction of blood volume). PUBLISHED
// typical values: ~0.45 men, ~0.40 women.
export const HCT_M = 0.45;
export const HCT_F = 0.40;

// Sea-level haemoglobin concentration, g/dL. PUBLISHED reference means.
export const HB_M = 14.8;
export const HB_F = 13.2;

// Plasma-volume contraction. It deepens with altitude and time, toward a
// plateau reached in 2-3 weeks. Model:
//   pvLoss(alt, day) = PVmax(alt) * (1 - exp(-day / TAU_PV))
// TAU_PV ~ 4 days. PVmax grows ~linearly with altitude above 1500 m to about
// 10% at 3000 m and ~22% at 5000 m. PUBLISHED anchors: Siebenmann 2015
// (-10.8% at 3454 m, day 4), Ryan/AltitudeOmics 2014 (~-13 to -15% at
// 5260 m), Beidleman 2017 model (-13 to -18% at 3500 m by day 7). The shape
// and the altitude slope are ASSUMED fits to those points.
export const TAU_PV = 4.0; // days
export function pvMax(altM) {
  const km = Math.max(0, (altM - 1500) / 1000);
  return Math.min(0.28, 0.045 * km);
}
export function plasmaLoss(altM, day) {
  return pvMax(altM) * (1 - Math.exp(-Math.max(0, day) / TAU_PV));
}

// Red-cell-mass gain. EPO rises within hours but new cells accrue slowly.
//   rcmGain(alt, day) = RCMmax(alt) * (1 - exp(-day / TAU_RCM))
// TAU_RCM ~ 25 days. RCMmax ~ 4% at 3500 m rising to ~12% by 5300 m for the
// first month, far from the large gains of residents over months-years.
// PUBLISHED anchors: Ryan 2014 (+3.7% at day 7, +7.6% at day 16, 5260 m),
// Siebenmann 2015 (+5.3% at day 28, 3454 m). The slope is ASSUMED.
export const TAU_RCM = 25.0; // days
export function rcmMax(altM) {
  const km = Math.max(0, (altM - 2000) / 1000);
  return Math.min(0.20, 0.03 * km);
}
export function rcmGain(altM, day) {
  return rcmMax(altM) * (1 - Math.exp(-Math.max(0, day) / TAU_RCM));
}

// Haemoglobin concentration on a given day. Hb lives in the red cells, so
//   [Hb] = Hb0 * (1 + rcm) / ( (1-Hct0)(1 - pvLoss) + Hct0 (1 + rcm) )
// the denominator being blood volume relative to baseline. Hemoconcentration
// (plasma loss) dominates the first days; new red cells add over weeks.
export function haemoglobin(altM, day, { hb0 = HB_M, hct0 = HCT_M } = {}) {
  const pv = plasmaLoss(altM, day);
  const rcm = rcmGain(altM, day);
  const volRatio = (1 - hct0) * (1 - pv) + hct0 * (1 + rcm);
  return hb0 * (1 + rcm) / volRatio;
}
