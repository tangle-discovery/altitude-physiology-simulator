// Are the intervals honest among the arms used for fitting? Leaves out one whole source at a time, refits, and predicts it.
// Uses only "fit" rows, so nothing here peeks at the held-out arms. Slow (minutes). Writes validation/illness-leave-one-out.json.
//   node validation/leave-one-out.mjs
import { writeFileSync } from 'node:fs';
import { arms, askOf, x, fit, rng, normal } from './fit-illness.mjs';
const logistic = z => 1 / (1 + Math.exp(-z)), data = arms('fit'), rows = [], r1 = z => Math.round(z * 10) / 10;
for (const s of [...new Set(data.map(d => d.source))]) {
  const f = fit(data.filter(d => d.source !== s), { seeds: [5, 17], rounds: 9000, burn: 3000, keep: 200 });
  for (const d of data.filter(d => d.source === s)) {
    const r = rng(9), out = [], mid = [];
    for (let rep = 0; rep < 8; rep++) for (const th of f.draws) {
      const e = x(th, { ...d, ask: askOf(d) }), p = logistic(e + Math.hypot(th.tauSource, th.tauArm) * normal(r)); if (!rep) mid.push(logistic(e));
      out.push(100 * Math.min(1, Math.max(0, p + Math.sqrt(p * (1 - p) / d.n) * normal(r))));
    }
    out.sort((a, b) => a - b); mid.sort((a, b) => a - b); const seen = 100 * d.ill / d.n, lo = out[Math.floor(.05 * out.length)], hi = out[Math.floor(.95 * out.length)];
    rows.push({ arm: d.id, source: s, n: d.n, seen: r1(seen), predicted: r1(100 * mid[mid.length >> 1]), lo: r1(lo), hi: r1(hi), hit: seen >= lo - .05 && seen <= hi + .05 });
  }
}
const mean = g => g.reduce((a, b) => a + b, 0) / g.length;
const result = { written: 'validation/leave-one-out.mjs', arms: rows.length, inside_90_interval: rows.filter(z => z.hit).length, mean_error_per_100: r1(mean(rows.map(z => Math.abs(z.seen - z.predicted)))), rows };
writeFileSync(new URL('illness-leave-one-out.json', import.meta.url), JSON.stringify(result, null, 1) + '\n');
console.log(result.arms, result.inside_90_interval, result.mean_error_per_100); for (const z of rows) if (!z.hit) console.log(JSON.stringify(z));
