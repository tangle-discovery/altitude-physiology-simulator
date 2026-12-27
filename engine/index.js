// index.js -- the public engine. Every name the contract (docs/HOW-IT-FITS.md)
// fixes lives here; the physiology sits in the small modules this imports.
// Pure, seeded, no DOM, same answer every time, Node or browser.
//
// illness() and spareNight() are defined in engine/illness.js;
// index.js only injects simulateTrip so spareNight can read oxygen gains.

import { pressure, inspiredPO2 } from './atmosphere.js';
import { haemoglobin } from './bloodvolume.js';
import { person, steadyState, homeBaseline } from './breathing.js';
import { simulateNight } from './night.js';
import { bloodColour } from './colour.js';
import { makeCrowd } from './crowd.js';
import { spareNight as placeSpareNight } from './illness.js';

export const VERSION = 'physio-1';
export { pressure, person, bloodColour, inspiredPO2 };
export { illness } from './illness.js';

const r1 = (x) => Math.round(x * 10) / 10;

// Night-summary window: a short run of the real delayed loop, then the
// emergent numbers are read off it (a few minutes per night, scaled to a rate). breathe() runs the same loop for as long as asked.
const SUM_SEC = 90, SUM_DT = 0.25, SUM_WARM = 24;

function preparePerson(who) {
  const p = (who && who._prepared) ? who : person(who || {});
  p._hb = haemoglobin(p.homeAlt || 0, p.homeAlt ? 400 : 0, { hb0: p.hb0, hct0: p.hct0 });
  p._base = homeBaseline(p);
  p._prepared = true;
  return p;
}

// simulateTrip(trip, who) -> { hours, nights }
// trip = { home, nights: [{alt, name}], hoursUp }
export function simulateTrip(trip, who = person()) {
  who = preparePerson(who);
  const base = who._base;
  const nights = [];
  const hours = [];

  for (let i = 0; i < trip.nights.length; i++) {
    const nd = trip.nights[i];
    const day = i + 1; // nights elapsed so far = days of acclimatisation
    const Hb = haemoglobin(nd.alt, day, { hb0: who.hb0, hct0: who.hct0 });
    const awake = steadyState(nd.alt, day, who, { hb: Hb, asleep: false, ...base });

    const nObj = { i, alt: nd.alt, name: nd.name, day, who, Hb, _base: base };
    const sim = simulateNight(nObj, SUM_SEC, { dt: SUM_DT, seed: 1234 + i * 7, warmup: SUM_WARM, alwaysBout: true });
    const m = sim.metrics;

    // A sleeping night mean cannot sit above the quiet-awake saturation; above
    // ~5500 m the model is extrapolating (flagged `beyond`) and the raw blend
    // can invert, so we clamp the night mean to the awake value.
    const spo2MeanNight = Math.min(m.spo2Mean, awake.SaO2);

    const night = {
      i, alt: nd.alt, name: nd.name,
      beyond: nd.alt > 5500, // above 5500 m the engine is extrapolation, not checked against data
      spo2Mean: r1(spo2MeanNight), spo2Low: r1(m.spo2Low),
      stopsPerHour: r1(m.stopsPerHour), cycle: r1(m.cycle), pctPeriodic: r1(m.pctPeriodic),
      awake: {
        SaO2: r1(awake.SaO2), PaO2: r1(awake.PaO2), PaCO2: r1(awake.PaCO2),
        pH: Math.round(awake.pH * 1000) / 1000, HCO3: r1(awake.HCO3),
        VE: r1(awake.VE), Hb: r1(Hb),
      },
      state: { drive: who.drive, day, hvr: who.hvr, acetazolamide: who.acetazolamide },
      // carried so breathe()/weave() can re-run the loop for this night
      who, day, Hb, _base: base,
    };
    nights.push(night);

    const asleep = sim.eup;
    for (let h = 0; h < 24; h++) {
      const sleeping = h >= 15 && h < 23;
      const ss = sleeping ? asleep : awake;
      hours.push({
        t: (day - 1) * 24 + h, alt: nd.alt, PB: r1(awake.PB), PIO2: r1(awake.PIO2),
        PAO2: r1(ss.PAO2), PaO2: r1(ss.PaO2), PaCO2: r1(ss.PaCO2),
        SaO2: r1(sleeping ? spo2MeanNight : ss.SaO2), pH: Math.round(ss.pH * 1000) / 1000,
        HCO3: r1(ss.HCO3), VE: r1(ss.VE), Hb: r1(Hb), asleep: sleeping,
      });
    }
  }
  // true if any night sits above 5500 m, where the engine is extrapolating
  // beyond the data it was checked against (the page shows this as a caveat).
  const beyond = nights.some((n) => n.beyond);
  return { hours, nights, beyond };
}

// breathe(night, seconds, {dt, seed}) -> {dt, n, vol, flow, spo2, paco2}
// The real time course from the delayed feedback loop, pauses and all.
export function breathe(night, seconds = 60, { dt = 0.1, seed = 1 } = {}) {
  const sim = simulateNight(night, seconds, { dt, seed, warmup: 45, doAnalyse: false });
  return { dt: sim.dt, n: sim.n, vol: sim.vol, flow: sim.flow, spo2: sim.spo2, paco2: sim.paco2 };
}

// weave(night, {rows, secondsPerRow, seed}) -> {rows: [{vol, spo2}], ...}
// windows spread across the eight-hour night, for drawing it.
export function weave(night, { rows = 24, secondsPerRow = 120, seed = 1, dt = 0.25 } = {}) {
  const out = [];
  for (let i = 0; i < rows; i++) {
    const b = simulateNight(night, secondsPerRow, { dt, seed: seed + i, warmup: i === 0 ? 40 : 6, doAnalyse: false });
    out.push({ vol: b.vol, spo2: b.spo2 });
  }
  return { secondsPerRow, dt, rows: out };
}

// crowd(trip, n, seed) -> [{who, nights}]
export const crowd = makeCrowd(simulateTrip);

// spareNight(trip, opts): illness model, with simulateTrip injected
// so it can report the oxygen gain of an extra night.
export function spareNight(trip, opts) {
  return placeSpareNight(trip, { simulate: simulateTrip, ...opts });
}
