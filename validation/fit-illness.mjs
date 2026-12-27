// Fits the illness curve to the study arms marked "fit" and nothing else. Node only, no packages, about a minute.
//   node validation/fit-illness.mjs         writes data/numbers/illness-model.json and engine/illness-model.js
// Method: binomial counts, log odds linear in the terms of engine/illness.js, one shift per source (a place, a season, a questioner)
// and one per arm, all sampled together by a random walk (Metropolis, one number at a time, fixed seed). Priors are printed below.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
if (!existsSync(new URL('engine/illness-model.js', root))) writeFileSync(new URL('engine/illness-model.js', root), 'export const model = {draws: [], centre: {}, studied: {}, basis: []};\n');
const { usedTo, logOdds } = await import('../engine/illness.js');

export function arms(use, dir = new URL('data/studies/', root)) {
  return readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))).filter(d => d.use === use);
}
export const askOf = d => ({ arrival: +(d.asked === 'arrival'), stay: +(d.asked === 'stay'), lls4: +(d.scale === 'lls4'), lls2018: +(d.scale === 'lls2018'), esqc: +(d.scale === 'esqc'), symptoms: +(d.scale === 'symptoms'), child: +/child|teen|adolesc|11 and 12/.test(d.who) });
export const x = (th, d) => logOdds(th, d.sleep_alt, usedTo(d.arrive_from, d.nights_before, th), d.ask, d.day_alt);

// name: [start, prior middle, prior spread, lowest, highest, first step]
export const PRIORS = {
  base: [-3, -3, 1.5, -9, 3, .3], height: [.3, .3, .5, 0, 3, .1], gap: [.8, .7, .5, 0, 3, .1], day: [.3, .3, .5, 0, 3, .1],
  k: [.3, .35, .25, .02, .95, .08], h0: [800, 750, 600, 0, 2000, 200],
  arrival: [0, 0, .7, -4, 4, .2], stay: [.3, .3, .7, -4, 4, .2], lls4: [0, -.4, .7, -4, 4, .2], lls2018: [0, -.4, .7, -4, 4, .2], esqc: [0, 0, .7, -4, 4, .2], symptoms: [0, 0, .7, -4, 4, .2], child: [0, 0, .7, -4, 4, .2],
  tauSource: [.5, 0, .7, .01, 3, .1], tauArm: [.3, 0, .5, .01, 3, .1],
};
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/** Four walks from different seeds, pooled. `form` swaps the curve (scripts/frontier.mjs tries another one). `rhat` near 1 means the walks agree. */
export function fit(data, { seeds = [11, 23, 47, 83], keep = 240, priors = PRIORS, ...rest } = {}) {
  const walks = seeds.map(seed => walk(data, { seed, keep: Math.round(keep / seeds.length), priors, ...rest })), names = Object.keys(priors);
  const mean = (ds, n) => ds.reduce((a, d) => a + d[n], 0) / ds.length, draws = walks.flatMap(w => w.draws), m = walks.length, rhat = {};
  for (const n of names) { const c = walks.map(w => mean(w.draws, n)), all = mean(draws, n), W = walks.reduce((a, w, i) => a + w.draws.reduce((b, d) => b + (d[n] - c[i]) ** 2, 0) / (w.draws.length - 1), 0) / m, B = c.reduce((a, z) => a + (z - all) ** 2, 0) / Math.max(1, m - 1); rhat[n] = W > 1e-9 ? Math.sqrt((W + B) / W) : 1; }
  return { draws, centre: Object.fromEntries(names.map(n => [n, mean(draws, n)])), rhat, data: walks[0].data };
}
function walk(data, { rounds = 24000, burn = 6000, keep = 60, seed = 11, priors = PRIORS, form = x } = {}) {
  data = data.map(d => ({ ...d, ask: askOf(d) }));
  const r = rng(seed), names = Object.keys(priors), th = {}, step = {}, hit = {}; for (const n of names) { th[n] = priors[n][0]; step[n] = priors[n][5]; hit[n] = 0; }
  const groups = [...new Set(data.map(d => d.source))], g = data.map(d => groups.indexOf(d.source)), members = groups.map((_, j) => g.flatMap((v, i) => v === j ? [i] : []));
  const u = groups.map(() => 0), v = data.map(() => 0), su = groups.map(() => .4), sv = data.map(() => .4);
  let X = data.map(d => form(th, d));
  const ll = (i, e) => data[i].ill * e - data[i].n * Math.log1p(Math.exp(e));
  const prior = n => -.5 * ((th[n] - priors[n][1]) / priors[n][2]) ** 2, inside = n => th[n] >= priors[n][3] && th[n] <= priors[n][4];
  const spread = (zs, t) => zs.reduce((a, z) => a - .5 * (z / t) ** 2, -zs.length * Math.log(t));
  const draws = [], every = Math.floor((rounds - burn) / keep);
  for (let it = 0; it < rounds; it++) {
    for (const n of names) {
      const old = th[n], a0 = prior(n); th[n] = old + step[n] * normal(r);
      let ok = inside(n), d = 0, X2 = X;
      if (ok) {
        d = prior(n) - a0;
        if (n === 'tauSource') d += spread(u, th[n]) - spread(u, old); else if (n === 'tauArm') d += spread(v, th[n]) - spread(v, old);
        else { X2 = data.map(q => form(th, q)); for (let i = 0; i < data.length; i++) d += ll(i, X2[i] + u[g[i]] + v[i]) - ll(i, X[i] + u[g[i]] + v[i]); }
        ok = Math.log(r()) < d;
      }
      if (ok) { X = X2; hit[n]++; } else th[n] = old;
      if (it < burn && it % 100 === 99) { step[n] *= hit[n] / 100 > .35 ? 1.2 : .85; hit[n] = 0; }
    }
    // slide the base against each slope (steeper curve, lower start), and against all source shifts: they mix slowly otherwise
    for (const n of ['height', 'gap', 'h0']) if (priors[n]?.[5]) {
      const c = 1.5 * step[n] * normal(r), old = th[n], b0 = th.base, a0 = prior(n) + prior('base'); th[n] += c; th.base -= n === 'h0' ? -c * th.gap / 1000 : c * 1.3;
      let ok = inside(n) && inside('base'), X2 = X, d = 0; if (ok) { X2 = data.map(q => form(th, q)); d = prior(n) + prior('base') - a0; for (let i = 0; i < data.length; i++) d += ll(i, X2[i] + u[g[i]] + v[i]) - ll(i, X[i] + u[g[i]] + v[i]); ok = Math.log(r()) < d; }
      if (ok) X = X2; else { th[n] = old; th.base = b0; }
    }
    { const c = .15 * normal(r), a0 = prior('base') + spread(u, th.tauSource); th.base += c; for (let j = 0; j < u.length; j++) u[j] -= c; if (Math.log(r()) < prior('base') + spread(u, th.tauSource) - a0) X = X.map(e => e + c); else { th.base -= c; for (let j = 0; j < u.length; j++) u[j] += c; } }
    for (let j = 0; j < u.length; j++) { const z = u[j] + su[j] * normal(r); let d = .5 * (u[j] ** 2 - z ** 2) / th.tauSource ** 2; for (const i of members[j]) d += ll(i, X[i] + z + v[i]) - ll(i, X[i] + u[j] + v[i]); if (Math.log(r()) < d) { u[j] = z; if (it < burn) su[j] *= 1.02; } else if (it < burn) su[j] *= .992; }
    for (let i = 0; i < v.length; i++) { const z = v[i] + sv[i] * normal(r); const d = .5 * (v[i] ** 2 - z ** 2) / th.tauArm ** 2 + ll(i, X[i] + u[g[i]] + z) - ll(i, X[i] + u[g[i]] + v[i]); if (Math.log(r()) < d) { v[i] = z; if (it < burn) sv[i] *= 1.02; } else if (it < burn) sv[i] *= .992; }
    if (it >= burn && (it - burn) % every === 0 && draws.length < keep) draws.push({ ...th });
  }
  return { draws, data };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = arms('fit'), t0 = Date.now(), f = fit(data), g3 = z => +z.toPrecision(3), names = Object.keys(PRIORS);
  // The shift of a new place, one per draw, spread evenly over the bell curve so that no seed is involved at use time.
  const q = p => { let lo = -6, hi = 6; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; let s = 0; const e = t => { const z = Math.abs(t) / Math.SQRT2, y = 1 / (1 + .3275911 * z), v = 1 - ((((1.061405429 * y - 1.453152027) * y + 1.421413741) * y - .284496736) * y + .254829592) * y * Math.exp(-z * z); return .5 + .5 * Math.sign(t) * v; }; s = e(m); if (s < p) lo = m; else hi = m; } return (lo + hi) / 2; };
  const N = f.draws.length, order = Array.from({ length: N }, (_, i) => (i * 97 + 31) % N);
  const draws = f.draws.map((d, i) => { const o = {}; for (const n of ['base', 'height', 'gap', 'day', 'k', 'h0']) o[n] = g3(d[n]); o.place = g3(q((order[i] + .5) / N) * Math.hypot(d.tauSource, d.tauArm)); return o; });
  const adults = data.filter(d => !askOf(d).child);
  const studied = { topBed: Math.max(...adults.map(d => d.sleep_alt)), topHome: Math.max(...adults.map(d => d.arrive_from)), topLeap: Math.max(...adults.map(d => d.sleep_alt - (d.nights_before.at(-1) ?? d.arrive_from))), mostNights: 14 };
  const model = { centre: Object.fromEntries(names.map(n => [n, g3(f.centre[n])])), draws, studied, basis: [...new Set(data.map(d => d.source))].sort(), arms: data.length, people: data.reduce((a, d) => a + d.n, 0) };
  const range = Object.fromEntries(names.map(n => { const s = f.draws.map(d => d[n]).sort((a, b) => a - b); return [n, [g3(s[Math.floor(.05 * N)]), g3(s[Math.floor(.95 * N)])]]; }));
  writeFileSync(new URL('engine/illness-model.js', root), '// Written by validation/fit-illness.mjs from the "fit" rows of data/studies/. Do not edit by hand.\nexport const model = ' + JSON.stringify(model).replace(/\},\{/g, '},\n{') + ';\n');
  writeFileSync(new URL('data/numbers/illness-model.json', root), JSON.stringify({
    id: 'illness-model', kind: 'computed', value: { centre: model.centre, range90: range, walks_agree: Object.fromEntries(names.map(n => [n, g3(f.rhat[n])])), arms: model.arms, people: model.people, sources: model.basis.length, studied, basis: model.basis }, unit: 'log odds; per km for height, gap and day; share per night for k; metres for h0',
    say: `a curve fitted to ${model.arms} study groups from ${model.basis.length} sources`, script: 'validation/fit-illness.mjs' }, null, 1) + '\n');
  for (const n of names) console.log(n.padEnd(10), String(model.centre[n]).padStart(8), ' 90%', range[n].join(' to '), ' walks agree', g3(f.rhat[n]));
  console.log(`${model.arms} arms, ${model.people} people, ${model.basis.length} sources, ${Date.now() - t0} ms`);
}
