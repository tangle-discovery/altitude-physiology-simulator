// How many people in every 100 get acute mountain sickness on a plan like this, learned from published counts of who fell ill.
// A statement about crowds. It cannot say who. Plain ES module, no dependencies, same answer every time.
//
//   illness({home: 200, nights: [{alt: 2800, name: 'Lodge'}, ...]})
//     -> {perHundred, lo, hi, inside, why, basis, night, ever, byNight}
//   spareNight(trip) -> [{insertAt, alt, name, perHundred, lo, hi, gain, gainLo, gainHi, spo2Gain, onTheWay}], best first
//
// The curve: log odds = base + height * (km slept above 2,500 m) + gap * (km slept above what the body is used to) + how it was asked.
// "What the body is used to" starts at home and moves a fixed share of the way to each night's bed, every night.
// Coefficients come from validation/fit-illness.mjs through engine/illness-model.js. Nothing here is typed in by hand.
import { model } from './illness-model.js';

const logistic = x => 1 / (1 + Math.exp(-x));

/** Height the body has got used to, in metres, after sleeping at each of `beds` in turn. th.k is the share gained per night. */
export function usedTo(home, beds, th) {
  let a = Math.max(home, th.h0);
  for (const h of beds) a += (Math.max(h, th.h0) - a) * th.k;
  return a;
}

/** Log odds of being ill at one bed. ask = {arrival, stay, lls4, lls2018, esqc, symptoms, child} as 0 or 1, day = highest point that day. */
export function logOdds(th, bed, used, ask, day = bed) {
  let x = th.base + th.height * Math.max(0, bed - 2500) / 1000 + th.gap * Math.max(0, bed - used) / 1000 + th.day * Math.max(0, day - bed) / 1000;
  if (ask) for (const key in ask) if (ask[key]) x += ask[key] * th[key];
  return x;
}

const sorted = xs => Float64Array.from(xs).sort();
const at = (s, q) => { const i = q * (s.length - 1), f = Math.floor(i); return s[f] + (s[Math.min(s.length - 1, f + 1)] - s[f]) * (i - f); };
const hundred = p => Math.round(p * 1000) / 10;

// The beds and the worst of them, for one draw of the coefficients.
function worst(th, home, alts, days, extra) {
  let used = Math.max(home, th.h0), best = -99, where = 0;
  for (let i = 0; i < alts.length; i++) {
    const x = logOdds(th, alts[i], used, null, days ? days[i] : alts[i]) + extra;
    if (x > best) { best = x; where = i; }
    used += (Math.max(alts[i], th.h0) - used) * th.k;
  }
  return [best, where];
}

function outside(trip) {
  const s = model.studied, alts = trip.nights.map(n => n.alt), top = Math.max(...alts), why = [];
  let from = trip.home, leap = 0; for (const a of alts) { leap = Math.max(leap, a - from); from = a; }
  if (top > s.topBed) why.push(`a bed at ${top} m is higher than any we could count people at (${s.topBed} m)`);
  if (trip.home > s.topHome) why.push(`people who live at ${trip.home} m are already used to height; the studies counted people from below ${s.topHome} m`);
  if (leap > s.topLeap) why.push(`one step of ${leap} m is bigger than any in the studies`);
  if (alts.length > s.mostNights) why.push(`the studies followed people for up to ${s.mostNights} nights`);
  return why;
}

/** People ill per 100 on the worst morning of a trip, Lake Louise score with 3 or more and a headache. */
export function illness(trip) {
  const alts = trip.nights.map(n => n.alt), days = trip.nights.some(n => n.day) ? trip.nights.map(n => Math.max(n.day || 0, n.alt)) : null;
  if (!alts.length) return { perHundred: 0, lo: 0, hi: 0, inside: false, why: 'no nights yet', basis: model.basis, night: 0, ever: 0, byNight: [] };
  const D = model.draws, mid = new Float64Array(D.length), wide = new Float64Array(D.length), votes = new Array(alts.length).fill(0);
  for (let d = 0; d < D.length; d++) {
    const th = D[d], [x, w] = worst(th, trip.home, alts, days, 0);
    mid[d] = x; wide[d] = x + th.place; votes[w]++;
  }
  const m = at(sorted(mid), .5), w = sorted(wide), c = model.centre; let used = Math.max(trip.home, c.h0);
  const byNight = alts.map((a, i) => { const p = logistic(logOdds(c, a, used, null, days ? days[i] : a)); used += (Math.max(a, c.h0) - used) * c.k; return hundred(p); });
  const no = outside(trip), night = votes.indexOf(Math.max(...votes));
  return {
    perHundred: hundred(logistic(m)), lo: hundred(logistic(at(w, .05))), hi: hundred(logistic(at(w, .95))),
    inside: !no.length,
    why: no.length ? 'Outside what was studied: ' + no.join('; ') + '.' : 'Inside the range of heights, homes and plans that studies counted.',
    basis: model.basis, night, ever: hundred(logistic(m + c.stay)), byNight,
  };
}

/** Every place one extra night could go, best first. `halfway` adds a stop on the way to the first bed above 2,500 m. simulate = simulateTrip, only for the oxygen gain. */
export function spareNight(trip, { simulate = null, halfway = true, who } = {}) {
  const D = model.draws, alts = trip.nights.map(n => n.alt), days = trip.nights.some(n => n.day) ? trip.nights.map(n => Math.max(n.day || 0, n.alt)) : null, out = [];
  if (!alts.length) return out;
  const now = D.map(th => worst(th, trip.home, alts, days, 0)[0]);
  const options = trip.nights.map((n, i) => ({ insertAt: i + 1, alt: n.alt, name: n.name, onTheWay: false }));
  // where the plan leaves low ground for its first bed above 2,500 m: a bed on the way
  const up = alts.findIndex(a => a > 2500), from = up > 0 ? alts[up - 1] : trip.home;
  if (halfway && up >= 0 && from < 1500 && (up === 0 || alts[up] - from >= 1500)) for (const alt of [1600, 2000, 2400]) options.unshift({ insertAt: up, alt, name: `a bed on the way at ${alt} m`, onTheWay: true });
  for (const o of options) {
    const a = [...alts.slice(0, o.insertAt), o.alt, ...alts.slice(o.insertAt)], y = days && [...days.slice(0, o.insertAt), o.alt, ...days.slice(o.insertAt)];
    const mid = new Float64Array(D.length), wide = new Float64Array(D.length), gain = new Float64Array(D.length);
    for (let d = 0; d < D.length; d++) { const x = worst(D[d], trip.home, a, y, 0)[0]; mid[d] = x; wide[d] = x + D[d].place; gain[d] = logistic(now[d]) - logistic(x); }
    const w = sorted(wide), g = sorted(gain);
    out.push({ ...o, perHundred: hundred(logistic(at(sorted(mid), .5))), lo: hundred(logistic(at(w, .05))), hi: hundred(logistic(at(w, .95))), gain: hundred(at(g, .5)), gainLo: hundred(at(g, .05)), gainHi: hundred(at(g, .95)), spo2Gain: null });
  }
  out.sort((p, q) => q.gain - p.gain || q.alt - p.alt);
  // The oxygen gain of the best place costs two full simulations, so it is worked out when somebody reads it, once.
  if (simulate && out.length) {
    const o = out[0], low = t => Math.min(...simulate(t, who).nights.map(n => n.spo2Mean)); let kept;
    Object.defineProperty(o, 'spo2Gain', { enumerable: true, configurable: true, get: () => kept ??= Math.round((low({ ...trip, nights: [...trip.nights.slice(0, o.insertAt), { alt: o.alt, name: o.name }, ...trip.nights.slice(o.insertAt)] }) - low(trip)) * 10) / 10 });
  }
  return out;
}
