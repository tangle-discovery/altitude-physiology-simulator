// crowd.js -- many healthy people, drawn from the MEASURED spread.
// Two healthy adults at the same altitude can sit a long way apart. The widest
// source of that spread is the hypoxic ventilatory response, which varies
// several-fold between people; the CO2 response, the alveolar-arterial gap,
// age and baseline haemoglobin add more. We sample each from its own
// distribution so the crowd fans out the way real cohorts do.

import { person } from './breathing.js';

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
// standard normal via Box-Muller
function gauss(rnd) {
  const u = Math.max(1e-9, rnd()), v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Spread of person traits.
//  hvr : hypoxic ventilatory response. LOGNORMAL, geometric SD ~1.6 (a roughly
//        3-fold spread between the 10th and 90th centile). PUBLISHED that HVR
//        varies several-fold in healthy adults (Weil 1970; Hirshman 1975).
//  hcvr: CO2 response. LOGNORMAL, geometric SD ~1.35. PUBLISHED moderate
//        between-person spread.
//  shunt/A-a: NORMAL around the age value; SD ~0.01 fraction. ASSUMED.
//  age : NORMAL, SD 12 y about the given mean. ASSUMED sampling.
//  hb0 : NORMAL, SD ~1.0 g/dL. PUBLISHED reference spread.
export const SPREAD = {
  lnHVR: Math.log(1.6), lnHCVR: Math.log(1.35), shunt: 0.012, age: 12, hb: 1.0,
};

// Draw one healthy person from the spread, around an optional seed person.
export function drawPerson(rnd, around = {}) {
  const base = person(around);
  const hvr = base.hvr * Math.exp(SPREAD.lnHVR * gauss(rnd));
  const hcvr = base.hcvr * Math.exp(SPREAD.lnHCVR * gauss(rnd));
  const age = Math.max(18, Math.round(base.age + SPREAD.age * gauss(rnd)));
  const shunt = Math.max(0.005, base.shunt + SPREAD.shunt * gauss(rnd));
  const hb0 = Math.max(10, base.hb0 + SPREAD.hb * gauss(rnd));
  return person({ ...around, hvr, hcvr, age, shunt, hb0 });
}

// crowd(trip, n, seed) -> [{who, nights}], n healthy people on the same trip.
// simulateTrip is injected to avoid a circular import; index.js wires it.
export function makeCrowd(simulateTrip) {
  return function crowd(trip, n = 100, seed = 7, around = {}) {
    const rnd = mulberry32(seed);
    const out = [];
    for (let i = 0; i < n; i++) {
      const who = drawPerson(rnd, around);
      out.push({ who, nights: simulateTrip(trip, who).nights });
    }
    return out;
  };
}
