// Scores the fitted illness curve on the study arms it never saw. Writes validation/illness-results.json.
//   node validation/check-illness.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { arms, askOf, x, fit, PRIORS, rng, normal } from './fit-illness.mjs';
import { logOdds, usedTo } from '../engine/illness.js';
const logistic = z => 1 / (1 + Math.exp(-z)), r1 = z => Math.round(z * 10) / 10;
const train = arms('fit'), test = arms('held-out');
const full = fit(train);
const pin = v => [v, v, 1e-6, v, v, 0];
const flat = d => ({ ...d, arrive_from: 0, nights_before: [], day_alt: d.sleep_alt });
const rival = fit(train.map(flat), { priors: { ...PRIORS, height: pin(0), day: pin(0), k: pin(0), h0: pin(0) } });
const average = 100 * train.reduce((a, d) => a + d.ill / d.n, 0) / train.length;

function predict(f, d, seed) {
  const r = rng(seed), out = [], mid = [];
  for (let rep = 0; rep < 8; rep++) for (const th of f.draws) {
    const e = x(th, { ...d, ask: askOf(d) }); if (!rep) mid.push(logistic(e));
    const p = logistic(e + Math.hypot(th.tauSource, th.tauArm) * normal(r));
    let k = 0; if (d.n > 200) k = Math.min(d.n, Math.max(0, Math.round(d.n * p + Math.sqrt(d.n * p * (1 - p)) * normal(r)))); else for (let i = 0; i < d.n; i++) k += r() < p;
    out.push(100 * k / d.n);
  }
  out.sort((a, b) => a - b); mid.sort((a, b) => a - b);
  return { mid: 100 * mid[mid.length >> 1], lo: out[Math.floor(.05 * out.length)], hi: out[Math.floor(.95 * out.length)] };
}
const rows = test.map((d, i) => {
  const p = predict(full, d, 100 + i), q = predict(rival, flat(d), 100 + i), seen = 100 * d.ill / d.n;
  return { arm: d.id, source: d.source, place: d.place, n: d.n, seen: r1(seen), predicted: r1(p.mid), lo: r1(p.lo), hi: r1(p.hi), hit: seen >= p.lo - .05 && seen <= p.hi + .05, miss: r1(p.mid - seen), height_alone: r1(q.mid) };
});
const mae = f => rows.reduce((a, z) => a + Math.abs(f(z) - z.seen), 0) / rows.length;
const bySource = f => { const g = {}; for (const z of rows) (g[z.source] ??= []).push(Math.abs(f(z) - z.seen)); const m = Object.values(g).map(v => v.reduce((a, b) => a + b, 0) / v.length); return m.reduce((a, b) => a + b, 0) / m.length; };
const width = rows.reduce((a, z) => a + z.hi - z.lo, 0) / rows.length;
const pairs = []; for (const s of new Set(rows.map(z => z.source))) { const g = rows.filter(z => z.source === s); for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (Math.abs(g[i].seen - g[j].seen) >= 5) pairs.push(Math.sign(g[i].seen - g[j].seen) === Math.sign(g[i].predicted - g[j].predicted)); }
// Fast against slow at one hut (Schneider 2002). Group sizes are not on file, so this contrast was used neither for fitting nor for scoring.
const ratio = (nb) => { const c = full.centre, e = nb.map(b => logOdds(c, 4559, usedTo(500, b, c), {})); return Math.exp(e[0] - e[1]); };
const odds = p => p / (100 - p);
const result = {
  written: 'validation/check-illness.mjs', arms: rows.length, sources: new Set(rows.map(z => z.source)).size, people: rows.reduce((a, z) => a + z.n, 0),
  inside_90_interval: rows.filter(z => z.hit).length, mean_error_per_100: r1(mae(z => z.predicted)), mean_error_by_source: r1(bySource(z => z.predicted)),
  mean_interval_width: r1(width),
  rivals: { one_average_for_all: { value: r1(average), mean_error_per_100: r1(mae(() => average)), by_source: r1(bySource(() => average)) }, height_alone: { mean_error_per_100: r1(mae(z => z.height_alone)), by_source: r1(bySource(z => z.height_alone)) } },
  order_right_within_a_study: { pairs: pairs.length, right: pairs.filter(Boolean).length },
  fast_against_slow_at_the_margherita_hut: { published_odds_ratio: { ill_before: r1(odds(58) / odds(33)), never_ill: r1(odds(31) / odds(11)) }, model_one_night_on_the_way_against_three: r1(ratio([[3000], [2000, 3000, 3600]])), source: 'schneider-2002', note: 'The paper calls an ascent slow when it took more than three days above 2,500 m. The camps in the model comparison are ours.' },
  rows: rows.sort((a, b) => Math.abs(b.miss) - Math.abs(a.miss)),
};
writeFileSync(new URL('illness-results.json', import.meta.url), JSON.stringify(result, null, 1) + '\n');
const { rows: _, ...top } = result; console.log(JSON.stringify(top, null, 1));
for (const z of result.rows) console.log((z.hit ? 'hit ' : 'MISS'), z.arm.padEnd(28), 'n', String(z.n).padStart(4), ' seen', String(z.seen).padStart(5), ' model', String(z.predicted).padStart(5), `(${z.lo} to ${z.hi})`, ' height alone', z.height_alone);
