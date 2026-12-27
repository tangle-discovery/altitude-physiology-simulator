// validation/run.mjs -- score the physiology engine against the outside
// measurements in validation/data/*.csv and write validation/results.json.
//
//   node validation/run.mjs
//
// No packages. Reads the CSVs, computes the model value for each row from the
// same engine the page uses, and reports the error, the error in units of the
// measurement's own spread (z), and the mean absolute error split by tuned vs
// held-out, by height band and by variable, plus the worst misses. Rows above
// 5500 m are flagged `beyond` (extrapolation) and reported in their own band,
// never averaged in with the checked range.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { person, simulateTrip } from '../engine/index.js';
import { steadyState, homeBaseline } from '../engine/breathing.js';
import { haemoglobin } from '../engine/bloodvolume.js';
import { drawPerson } from '../engine/crowd.js';

const here = dirname(fileURLToPath(import.meta.url));

// --- a plain-comma CSV reader (our files have no quoted commas) ------------
function readCsv(name) {
  const text = readFileSync(join(here, 'data', name), 'utf8').trim();
  const lines = text.split('\n');
  const head = lines[0].split(',');
  return lines.slice(1).map((ln) => {
    const cells = ln.split(',');
    const row = {};
    head.forEach((h, i) => (row[h] = cells[i]));
    return row;
  });
}

// --- model side: one median person, reused -------------------------------
const who = person();
const base = homeBaseline(who);
function awake(alt, day) {
  const Hb = haemoglobin(alt, day, { hb0: who.hb0, hct0: who.hct0 });
  return steadyState(alt, day, who, { hb: Hb, asleep: false, ...base });
}
// night metrics after `day` nights at one altitude (acclimatisation included)
const nightCache = new Map();
function night(alt, day) {
  const key = alt + '/' + day;
  if (!nightCache.has(key)) {
    const trip = { nights: Array.from({ length: Math.max(1, day) }, () => ({ alt })) };
    const out = simulateTrip(trip, who);
    nightCache.set(key, out.nights[out.nights.length - 1]);
  }
  return nightCache.get(key);
}

const MMHG_PER_KPA = 7.5006;

// map a row to the model's prediction for that row's variable
function modelValue(row) {
  const alt = +row.altitude_m, day = +row.day, v = row.variable;
  switch (row.phase) {
    case 'awake': {
      const s = awake(alt, day);
      if (v === 'PaO2') return s.PaO2;
      if (v === 'PaCO2') return s.PaCO2;
      if (v === 'SaO2') return s.SaO2;
      if (v === 'pH') return s.pH;
      if (v === 'HCO3') return s.HCO3;
      break;
    }
    case 'awakeAlv': {
      const s = awake(alt, day);
      if (v === 'PAO2') return s.PAO2;
      break;
    }
    case 'resident': {
      // the model is an acclimatised lowlander on its plateau, not a lifelong
      // resident; this comparison carries that caveat (see the row note).
      return awake(alt, day).SaO2;
    }
    case 'night': {
      const n = night(alt, day);
      if (v === 'AHI' || v === 'cyclesPerHour') return n.stopsPerHour;
      if (v === 'nightSpO2') return n.spo2Mean;
      if (v === 'cycleLength') return n.cycle;
      break;
    }
    case 'rate': {
      if (v === 'PaO2_rate') {
        const p1 = awake(alt, 1).PaO2, p16 = awake(alt, 16).PaO2;
        return ((p16 - p1) / 15) / MMHG_PER_KPA; // kPa per day
      }
      break;
    }
  }
  throw new Error('no model mapping for ' + row.phase + '/' + v);
}

function band(alt) {
  if (alt > 5500) return 'beyond';
  if (alt >= 4500) return 'high';
  if (alt >= 3000) return 'mid';
  return 'low';
}

// --- score every row ------------------------------------------------------
const files = ['bloodgas.csv', 'night.csv', 'residents.csv'];
const rows = [];
for (const f of files) {
  for (const r of readCsv(f)) {
    const measured = +r.mean, spread = +r.spread;
    const model = modelValue(r);
    const error = model - measured;
    const absError = Math.abs(error);
    const z = spread > 0 ? absError / spread : absError;
    const bnd = band(+r.altitude_m);
    rows.push({
      source: r.source, where: r.where, n: +r.n,
      altitude_m: +r.altitude_m, day: +r.day, phase: r.phase,
      variable: r.variable, unit: r.unit,
      measured, spread, model: round(model, 3), error: round(error, 3),
      absError: round(absError, 3), z: round(z, 2),
      use: r.use, band: bnd, beyond: bnd === 'beyond', note: r.note,
    });
  }
}

function round(x, d) { const k = 10 ** d; return Math.round(x * k) / k; }

// --- aggregates -----------------------------------------------------------
function agg(subset) {
  if (!subset.length) return null;
  const meanZ = subset.reduce((a, b) => a + b.z, 0) / subset.length;
  const within = subset.filter((r) => r.absError <= r.spread).length;
  return {
    n: subset.length,
    meanZ: round(meanZ, 2),
    withinSpread: within,
    withinSpreadPct: round((100 * within) / subset.length, 0),
  };
}
function groupBy(key) {
  const out = {};
  for (const r of rows) (out[r[key]] ||= []).push(r);
  const res = {};
  for (const k of Object.keys(out)) res[k] = agg(out[k]);
  return res;
}
// mean absolute error per variable (kept in each variable's own unit)
function maeByVariable() {
  const out = {};
  for (const r of rows) (out[r.variable] ||= []).push(r);
  const res = {};
  for (const k of Object.keys(out)) {
    const s = out[k];
    res[k] = {
      n: s.length, unit: s[0].unit,
      mae: round(s.reduce((a, b) => a + b.absError, 0) / s.length, 2),
      meanZ: round(s.reduce((a, b) => a + b.z, 0) / s.length, 2),
    };
  }
  return res;
}

// tuned vs held-out, each also split checked (<=5500) vs beyond
const byUse = {};
for (const use of ['tuned', 'held-out']) {
  const all = rows.filter((r) => r.use === use);
  byUse[use] = {
    all: agg(all),
    checked: agg(all.filter((r) => !r.beyond)),
    beyond: agg(all.filter((r) => r.beyond)),
  };
}

const worst = [...rows].sort((a, b) => b.z - a.z).slice(0, 8);

// --- panel shape for the check hour's saturation chart --------------------
// A small deterministic PRNG so the band is the same every run.
function prng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function pct(sorted, p) {
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))));
  return round(sorted[i], 1);
}
// model SaO2 on arrival (day 1) across a crowd, 5th/50th/95th percentile.
function bandAt(alt) {
  const rnd = prng(20261224 + alt);
  const sats = [];
  for (let i = 0; i < 200; i++) {
    const p = drawPerson(rnd);
    const b = homeBaseline(p);
    const Hb = haemoglobin(alt, 1, { hb0: p.hb0, hct0: p.hct0 });
    sats.push(steadyState(alt, 1, p, { hb: Hb, asleep: false, ...b }).SaO2);
  }
  sats.sort((a, b) => a - b);
  return { alt, lo: pct(sats, 0.05), mid: pct(sats, 0.5), hi: pct(sats, 0.95) };
}
const bandSteps = [0, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4300, 4500, 5000, 5300, 5500, 6000, 6500, 7000, 8000];
const bands = bandSteps.map(bandAt);

// measured SaO2 points (the resident survey is the one SaO2 dataset we have;
// all held out). Model value is the acclimatised plateau (day in the row),
// since residents are fully acclimatised, not day-1 arrivals.
const satPoints = rows.filter((r) => r.variable === 'SpO2' || r.variable === 'SaO2');
const points = satPoints.map((r) => ({
  alt: r.altitude_m, sat: r.measured, sd: r.spread, n: r.n,
  source: r.source, held_out: r.use !== 'tuned', day: r.day,
  model: r.model, resident: r.phase === 'resident', note: r.note,
}));
const heldSat = satPoints.filter((r) => r.use !== 'tuned');
const errBlock = {
  mean: satPoints.length ? round(satPoints.reduce((a, b) => a + b.absError, 0) / satPoints.length, 2) : null,
  held_out_mean: heldSat.length ? round(heldSat.reduce((a, b) => a + b.absError, 0) / heldSat.length, 2) : null,
};

// a few blood-gas points, both tuned and held out, for a second panel.
const gasVars = new Set(['PaO2', 'PaCO2', 'PAO2']);
const gases = rows.filter((r) => gasVars.has(r.variable)).map((r) => ({
  alt: r.altitude_m, variable: r.variable, unit: r.unit,
  value: r.measured, sd: r.spread, n: r.n, model: r.model,
  source: r.source, held_out: r.use !== 'tuned', day: r.day,
  beyond: r.beyond, note: r.note,
}));

const held_out_note =
  'Points are lifelong Andean residents (fully acclimatised), compared with the ' +
  'acclimatised model; they are not day-1 arrivals, so they sit above the arrival band. ' +
  'Gas points at 8,400-8,848 m are beyond 5,500 m and are model extrapolation.';

const results = {
  generated: new Date().toISOString().slice(0, 10),
  engine: 'physio-1',
  note: 'z is the absolute error in units of the measurement\'s own reported spread. ' +
        'Rows above 5500 m are extrapolation (beyond) and are reported separately.',
  nRows: rows.length,
  // --- keys the check hour's panel reads (loose shape; extra keys ignored) ---
  bands,
  points,
  gases,
  error: errBlock,
  held_out_note,
  summary: {
    byUse,
    byBand: groupBy('band'),
    byVariable: maeByVariable(),
    worstMisses: worst.map((r) => ({
      source: r.source, altitude_m: r.altitude_m, day: r.day,
      variable: r.variable, measured: r.measured, model: r.model,
      error: r.error, z: r.z, use: r.use, band: r.band,
    })),
  },
  rows,
};

writeFileSync(join(here, 'results.json'), JSON.stringify(results, null, 2));

// --- print ----------------------------------------------------------------
const L = (s) => console.log(s);
L('Physiology engine validation (' + results.generated + '), ' + rows.length + ' measurements');
L('');
L('By use (meanZ = mean error in units of each measurement\'s spread):');
for (const use of ['tuned', 'held-out']) {
  const u = byUse[use];
  const c = u.checked, b = u.beyond;
  L('  ' + use.padEnd(9) +
    ' checked(<=5500m): ' + (c ? `n=${c.n} meanZ=${c.meanZ} within-spread ${c.withinSpread}/${c.n}` : '-') +
    (b ? `  | beyond: n=${b.n} meanZ=${b.meanZ}` : ''));
}
L('');
L('By height band:');
for (const bnd of ['low', 'mid', 'high', 'beyond']) {
  const a = results.summary.byBand[bnd];
  if (a) L('  ' + bnd.padEnd(7) + ' n=' + a.n + ' meanZ=' + a.meanZ + ' within-spread ' + a.withinSpread + '/' + a.n);
}
L('');
L('By variable (mae in the variable\'s own unit):');
for (const [k, v] of Object.entries(results.summary.byVariable)) {
  L('  ' + k.padEnd(13) + ' n=' + v.n + ' mae=' + v.mae + ' ' + v.unit + ' (meanZ=' + v.meanZ + ')');
}
L('');
L('Worst misses (by z):');
for (const r of worst) {
  L('  ' + r.source.padEnd(16) + ' ' + String(r.altitude_m).padStart(5) + 'm d' + r.day +
    ' ' + r.variable.padEnd(12) + ' measured ' + r.measured + ' model ' + r.model +
    ' (z=' + r.z + ', ' + r.use + '/' + r.band + ')');
}
L('');
L('Wrote ' + join(here, 'results.json'));
