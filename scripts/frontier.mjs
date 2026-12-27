// The spare night: one extra night, put at every possible stop of 100 and more published routes. Question and prediction: frontier.md.
//   node scripts/frontier.mjs        reads data/routes.csv, data/trips, data/studies; writes validation/frontier-results.json
//
// WHAT WE COUNT, written down before the list was run. (Before this file existed we had put 18 single trips through the engine to
// see that it works, so we knew that the best stop often sits just below the worst night. We had not counted anything over a list.)
//  route     a published way up that sleeps above 3,000 m. Lists with the same heights count once.
//  place     nights in a row at the same bed are one place. The spare night is added there. If the first bed is above 2,500 m and home is
//            below 1,500 m, a bed on the way at 1,600, 2,000 or 2,400 m is offered as well, whether or not a town lies there.
//  gain      people ill per 100 on the worst morning, without the spare night minus with it. Best = the largest middle gain.
//  line 1    the largest jump = the most metres gained above 2,500 m between two beds in a row. Equal jumps all count.
//            Second reading, also counted: the largest whole jump that ends above 2,500 m. If the jump starts at home, the stop
//            before it is a bed on the way.
//  first     the first stop above 2,500 m.   last  the last stop before the highest bed, or the highest bed itself.
//  line 2    middle gain at the best place: 3 to 8, under 2, above 12.
//  line 3    home below 1,500 m and first bed above 2,800 m: best bed on the way against one more night at the first bed.
// THE SAME COUNT UNDER OTHER RULES, because the curve we fitted has a form, and the form may be what answers:
//  nights    all mornings of the plan added up instead of the worst one (the spare night's own morning included)
//  bank      another curve, fitted to the same arms: nights are banked as height above 1,200 m times days and never fade
//  army      the published equation of Beidleman 2019, not fitted by us: only for a bed between 3,700 and 4,600 m
//  memory    the fitted curve with its memory set to fast or slow
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { model } from '../engine/illness-model.js';
import { logOdds, usedTo } from '../engine/illness.js';
import { arms, askOf, fit, PRIORS, rng, normal } from '../validation/fit-illness.mjs';
const root = new URL('../', import.meta.url), read = p => readFileSync(new URL(p, root), 'utf8'), P = z => 1 / (1 + Math.exp(-z));
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b), i = p * (s.length - 1), f = Math.floor(i); return s[f] + (s[Math.min(f + 1, s.length - 1)] - s[f]) * (i - f); };
const r1 = z => Math.round(z * 10) / 10, mean = a => a.reduce((x, y) => x + y, 0) / a.length, pct = (a, f) => Math.round(100 * a.filter(f).length / a.length);

// ---------- the routes
const cells = line => { const out = []; let c = '', on = false; for (const ch of line) { if (ch === '"') on = !on; else if (ch === ',' && !on) { out.push(c); c = ''; } else c += ch; } return [...out, c]; };
const [head, ...lines] = read('data/routes.csv').trim().split('\n').map(cells);
const listed = lines.map(l => Object.fromEntries(head.map((h, i) => [h, l[i]]))).map(r => ({ id: r.id, name: r.name, region: r.region, home: +r.home, nights: r.nights.split('|').map(n => { const i = n.lastIndexOf(':'); return { name: n.slice(0, i), alt: +n.slice(i + 1) }; }) }));
const REGION = { 'everest-base-camp': 'Nepal, Everest', 'everest-base-camp-rushed': 'Nepal, Everest', 'kilimanjaro-marangu': 'Kilimanjaro', 'kilimanjaro-machame': 'Kilimanjaro', 'kilimanjaro-lemosho': 'Kilimanjaro', 'annapurna-circuit': 'Nepal, Annapurna', 'lhasa-by-plane': 'Tibet and China', 'lhasa-by-train': 'Tibet and China', 'leh-fly-in': 'India and Pakistan', 'alps-hut-weekend': 'Europe and Iran', 'mont-blanc': 'Europe and Iran', 'mount-whitney': 'North America', 'mount-rainier': 'North America', 'colorado-ski-week': 'North America' };
const trips = readdirSync(new URL('data/trips/', root)).filter(f => f.endsWith('.json')).map(f => JSON.parse(read('data/trips/' + f))).filter(t => t.id !== 'long-flight').map(t => ({ id: t.id, name: t.name, region: REGION[t.id] ?? 'Andes', home: t.home, nights: t.nights.map(n => ({ name: n.name, alt: n.alt })) }));
const seen = new Set(), routes = [], dropped = { twice: [], low: [] };
for (const r of [...trips, ...listed]) {
  const key = r.home + ':' + r.nights.map(n => n.alt).join();
  if (Math.max(...r.nights.map(n => n.alt)) <= 3000) dropped.low.push(r.id); else if (seen.has(key)) dropped.twice.push(r.id); else { seen.add(key); routes.push(r); }
}

function places(r) {
  const out = []; r.nights.forEach((n, i) => { const l = out.at(-1); if (l && l.alt === n.alt) l.at = i + 1; else out.push({ name: n.name, alt: n.alt, at: i + 1, first: i }); });
  if (r.nights[0].alt > 2500 && r.home < 1500) for (const alt of [2400, 2000, 1600]) out.unshift({ name: `on the way, ${alt} m`, alt, at: 0, way: true });
  return out;
}
const withNight = (r, p) => { const a = r.nights.map(n => n.alt); a.splice(p.at, 0, p.alt); return a; };
function jumpStops(r, whole) {     // indexes into places(r) that sit just before the largest jump
  const ps = places(r), real = ps.filter(p => !p.way), jumps = real.map((p, i) => { const from = i ? real[i - 1].alt : r.home; return p.alt <= 2500 ? 0 : whole ? p.alt - from : p.alt - Math.max(2500, from); });
  const top = Math.max(...jumps), hit = new Set();
  jumps.forEach((j, i) => { if (j < top - .5) return; if (i) hit.add(ps.indexOf(real[i - 1])); else ps.forEach((p, k) => p.way && hit.add(k)); });
  return hit;
}
function where(r, ps, i) {
  const p = ps[i], real = ps.filter(z => !z.way), k = real.indexOf(p), top = real.findIndex(z => z.alt === Math.max(...real.map(y => y.alt))), firstHigh = real.findIndex(z => z.alt > 2500);
  if (p.way) return 'on the way'; if (k >= top) return 'highest bed or later'; if (k < firstHigh) return 'below 2,500 m, on the route'; if (k === firstHigh && k === top - 1) return 'first high stop and last before the top'; if (k === firstHigh) return 'first high stop'; if (k === top - 1) return 'last stop before the highest bed'; return 'a stop in between';
}

// ---------- the rules. Each gives, for a list of beds, the chance of being ill; the best place is the one that lowers it most.
const line = (th, home, alts) => { let u = usedTo(home, [], th); return alts.map(a => { const e = logOdds(th, a, u, null); u += (Math.max(a, th.h0) - u) * th.k; return e; }); };
const bankLine = (th, home, alts) => { let b = th.homeBank * Math.max(0, home - 1200) / 1000; return alts.map(a => { const e = th.base + th.height * Math.max(0, a - 2500) / 1000 - th.bank * b; b += Math.max(0, a - 1200) / 1000; return e; }); };
const army = (home, alts) => { let b = Math.max(0, home - 1200) / 1000, worst = null; for (const a of alts) { b += Math.max(0, a - 1200) / 1000; if (a >= 3700 && a <= 4600) worst = Math.max(worst ?? -99, 2.188 - .5335 * b); } return worst; };
// the banked curve, fitted with the same machinery to the same arms
const bankPriors = { ...PRIORS, base: [-2, -2, 1.5, -9, 5, .3], height: [1, .8, .7, 0, 5, .1], bank: [.2, .3, .3, 0, 3, .05], homeBank: [.5, 1, 1, 0, 9, .2] }; for (const n of ['gap', 'k', 'h0']) delete bankPriors[n];
const bankForm = (th, d) => { let e = bankLine(th, d.arrive_from, [...d.nights_before, d.sleep_alt]).at(-1) + th.day * Math.max(0, d.day_alt - d.sleep_alt) / 1000; const ask = d.ask ?? askOf(d); for (const k in ask) if (ask[k]) e += th[k]; return e; };
const bank = fit(arms('fit'), { priors: bankPriors, form: bankForm }), main = model.draws;

const D = main.length;
function run(r, draws, lineOf, goal = 'worst') {
  const ps = places(r), alts = r.nights.map(n => n.alt), score = xs => goal === 'worst' ? P(Math.max(...xs)) : xs.reduce((a, x) => a + P(x), 0);
  const now = draws.map(th => score(lineOf(th, r.home, alts))), rows = ps.map(p => { const a = withNight(r, p); return draws.map((th, d) => 100 * (now[d] - score(lineOf(th, r.home, a)))); });
  const mid = rows.map(g => q(g, .5)); let best = 0; mid.forEach((g, i) => { if (g > mid[best] + 1e-9) best = i; });
  const wins = ps.map(() => 0), choice = []; for (let d = 0; d < draws.length; d++) { let b = 0; for (let i = 1; i < ps.length; i++) if (rows[i][d] > rows[b][d] + 1e-9) b = i; wins[b]++; choice.push(b); }
  return { ps, rows, mid, best, wins: wins.map(w => w / draws.length), choice, now: 100 * q(now, .5) };
}

// ---------- the count
const table = routes.map(r => {
  const m = run(r, main, line), stops = jumpStops(r, false), whole = jumpStops(r, true), nights = run(r, main, line, 'nights'), b = run(r, bank.draws, bankLine), alts = r.nights.map(n => n.alt);
  const fast = run(r, main.map(t => ({ ...t, k: .7 })), line), slow = run(r, main.map(t => ({ ...t, k: .1 })), line);
  const rule = Math.max(...[...stops].map(i => m.mid[i])), g = m.rows[m.best], rate = main.map(t => 100 * P(Math.max(...line(t, r.home, alts)) + t.place));
  // the gain at a place whose own rate is unknown too: the shift of the place moves both sides
  const wide = main.map(t => { const a = withNight(r, m.ps[m.best]); return 100 * (P(Math.max(...line(t, r.home, alts)) + t.place) - P(Math.max(...line(t, r.home, a)) + t.place)); });
  const a0 = army(r.home, alts); let armyBest = null; if (a0 !== null) { const gs = m.ps.map(p => P(a0) - P(army(r.home, withNight(r, p)))); const t = Math.max(...gs); armyBest = { best: gs.findIndex(z => z > t - 1e-9), gain: 100 * t, all: gs }; }
  const name = (o, i) => `${o.ps[i].name}${o.ps[i].way ? '' : ' (' + o.ps[i].alt + ' m)'}`;
  // four rules a person could use without a computer, looked at AFTER the count of line 1 had come out
  const real = m.ps.map((p, i) => i).filter(i => !m.ps[i].way), topAt = real.findIndex(i => m.ps[i].alt === Math.max(...alts)), way = m.ps.map((p, i) => p.way ? i : -1).filter(i => i >= 0), before = k => k > 0 ? m.mid[real[k - 1]] : way.length ? Math.max(...way.map(i => m.mid[i])) : 0;
  const steep = real.map((i, k) => Math.max(0, m.ps[i].alt - 2500) + Math.max(0, m.ps[i].alt - (k ? m.ps[real[k - 1]].alt : r.home))), hard = steep.indexOf(Math.max(...steep));
  const simple = { before_the_largest_jump: rule, before_the_highest_bed: before(topAt), at_the_first_high_stop: m.mid[real.find(i => m.ps[i].alt > 2500)], before_the_bed_that_is_high_and_a_big_jump: before(hard) };
  const row = { id: r.id, name: r.name, region: r.region, home: r.home, top: Math.max(...alts), ill: r1(m.now), ill_lo: r1(q(rate, .05)), ill_hi: r1(q(rate, .95)), best: name(m, m.best), where: where(r, m.ps, m.best), gain: r1(m.mid[m.best]), lo: r1(q(wide, .05)), hi: r1(q(wide, .95)),
    before_largest_jump: stops.has(m.best), before_largest_whole_jump: whole.has(m.best), rule_gain: r1(rule), loss: Object.fromEntries(Object.entries(simple).map(([k, v]) => [k, r1(m.mid[m.best] - v)])), votes: m.choice.map(i => +stops.has(i)).join(''), sure: Math.round(100 * m.wins[m.best]) / 100,
    nights_best: name(nights, nights.best), nights_rule: stops.has(nights.best), nights_where: where(r, nights.ps, nights.best), nights_gain: r1(nights.mid[nights.best]),
    bank_best: name(b, b.best), bank_rule: stops.has(b.best), bank_where: where(r, b.ps, b.best), bank_gain: r1(b.mid[b.best]),
    army_best: armyBest && name(m, armyBest.best), army_rule: armyBest && stops.has(armyBest.best), army_gain: armyBest && r1(armyBest.gain), army_where: armyBest && where(r, m.ps, armyBest.best),
    fast_rule: stops.has(fast.best), slow_rule: stops.has(slow.best), gains: m.ps.map((p, i) => [p.name, p.alt, r1(m.mid[i])]) };
  if (r.home < 1500 && alts[0] > 2800) {
    const way = m.ps.map((p, i) => p.way ? i : -1).filter(i => i >= 0), stay = m.ps.findIndex(p => !p.way), w = way.reduce((a, i) => m.mid[i] > m.mid[a] ? i : a, way[0]), wn = way.reduce((a, i) => nights.mid[i] > nights.mid[a] ? i : a, way[0]), wb = way.reduce((a, i) => b.mid[i] > b.mid[a] ? i : a, way[0]);
    row.straight_up = { first_bed: alts[0], on_the_way: r1(m.mid[w]), extra_at_first_bed: r1(m.mid[stay]), chance_on_the_way_is_better: Math.round(100 * main.filter((_, d) => m.rows[w][d] > m.rows[stay][d] + 1e-9).length / D) / 100, equal: Math.abs(m.mid[w] - m.mid[stay]) < .05, nights: [r1(nights.mid[wn]), r1(nights.mid[stay])], bank: [r1(b.mid[wb]), r1(b.mid[stay])] };
  }
  return row;
});
const regions = [...new Set(table.map(z => z.region))], byRegion = f => Math.round(mean(regions.map(g => { const t = table.filter(z => z.region === g); return 100 * t.filter(f).length / t.length; })));
const tally = key => { const o = {}; for (const z of table) if (z[key]) o[z[key]] = (o[z[key]] ?? 0) + 1; return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1])); };
const firstOrLast = k => z => /first|last|highest/.test(z[k]), straight = table.filter(z => z.straight_up).map(z => z.straight_up), armyRows = table.filter(z => z.army_best), G = table.map(z => z.gain);

// ---------- does the machinery get real trials right? Same people, or people drawn by lot, sent up with and without nights on the way.
const study = id => JSON.parse(read(`data/studies/${id}.json`)), diff = (a, b) => { const w = (k, n) => { const z = 1.645, p = k / n, c = (p + z * z / (2 * n)) / (1 + z * z / n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n); return [p, c - h, c + h]; }, [p, pl, ph] = w(a.ill, a.n), [o, ol, oh] = w(b.ill, b.n); return [100 * (p - o), 100 * (p - o - Math.sqrt((p - pl) ** 2 + (oh - o) ** 2)), 100 * (p - o + Math.sqrt((ph - p) ** 2 + (o - ol) ** 2))]; };
const pair = (without, withIt, say) => {
  const a = study(without), b = study(withIt), [s, lo, hi] = diff(a, b), r = rng(5), sim = [], ask = askOf(a), e = (th, d) => logOdds(th, d.sleep_alt, usedTo(d.arrive_from, d.nights_before, th), askOf(d), d.day_alt);
  const mid = main.map(t => { const th = { ...model.centre, ...t }; return 100 * (P(e(th, a) + t.place) - P(e(th, b) + t.place)); });
  const bk = bank.draws.map(th => 100 * (P(bankForm(th, a)) - P(bankForm(th, b))));
  for (let i = 0; i < 4000; i++) { const t = main[i % D], th = { ...model.centre, ...t }, s1 = normal(r) * model.centre.tauArm, s2 = normal(r) * model.centre.tauArm, draw = (p, n) => { let k = 0; for (let j = 0; j < n; j++) k += r() < p; return 100 * k / n; }; sim.push(draw(P(e(th, a) + t.place + s1), a.n) - draw(P(e(th, b) + t.place + s2), b.n)); }
  return { say, use: a.use, without: `${a.ill} of ${a.n}`, with: `${b.ill} of ${b.n}`, seen: r1(s), seen_lo: r1(lo), seen_hi: r1(hi), model: r1(q(mid, .5)), model_lo: r1(q(sim, .05)), model_hi: r1(q(sim, .95)), inside: s >= q(sim, .05) && s <= q(sim, .95), bank: r1(q(bk, .5)) };
};
const trials = [
  pair('pikes-direct', 'pikes-after-2500', 'two nights at 2,500 m before 4,300 m (Beidleman 2018)'), pair('pikes-direct', 'pikes-after-3000', 'two nights at 3,000 m before 4,300 m (Beidleman 2018)'), pair('pikes-direct', 'pikes-after-3500', 'two nights at 3,500 m before 4,300 m (Beidleman 2018)'),
  pair('chamber-4300-before', 'pikes-after-6-days-2200', 'six nights at 2,200 m before 4,300 m, the same men (Beidleman 2009)'), pair('pikes-table-direct-2006', 'pikes-table-after-4-days-2000', 'four nights at 2,000 m before 4,300 m, two different studies (Beidleman 2019)'),
  pair('kilimanjaro-marangu-no-rest', 'kilimanjaro-marangu-rest', 'one spare night at 3,760 m before 4,730 m, people chose for themselves (Jackson 2010)'),
];
// which curve does better on arms neither was fitted to?
const held = arms('held-out'), err = f => r1(mean(held.map(d => Math.abs(100 * d.ill / d.n - f(d))))), mainErr = err(d => 100 * q(main.map(t => P(logOdds({ ...model.centre, ...t }, d.sleep_alt, usedTo(d.arrive_from, d.nights_before, t), askOf(d), d.day_alt))), .5)), bankErr = err(d => 100 * q(bank.draws.map(t => P(bankForm(t, d))), .5));

const lineOne = k => ({ routes: table.filter(z => z[k] !== null).length, share: pct(table.filter(z => z[k] !== null), z => z[k]) });
const out = {
  written: 'scripts/frontier.mjs', routes: table.length, left_out: dropped, regions: Object.fromEntries(regions.map(g => [g, table.filter(z => z.region === g).length])),
  line_1: { registered: 'before the largest jump on at least 80 in 100', share: pct(table, z => z.before_largest_jump), each_region_once: byRegion(z => z.before_largest_jump), whole_jump_reading: pct(table, z => z.before_largest_whole_jump), where: tally('where'), first_or_last_share: pct(table, firstOrLast('where')),
    share_90: [.05, .95].map(p => Math.round(q(main.map((_, d) => 100 * mean(table.map(z => +z.votes[d]))), p))),
    rules_of_thumb_after_the_look: Object.fromEntries(Object.keys(table[0].loss).map(k => [k, { average_loss: r1(mean(table.map(z => z.loss[k]))), within_1_of_the_best: pct(table, z => z.loss[k] <= 1) }])), middle_certainty_of_the_best_place: q(table.map(z => z.sure), .5),
    under_other_rules: { nights: { ...lineOne('nights_rule'), where: tally('nights_where') }, bank: { ...lineOne('bank_rule'), where: tally('bank_where') }, army: { ...lineOne('army_rule'), where: tally('army_where') }, memory_fast: lineOne('fast_rule'), memory_slow: lineOne('slow_rule') } },
  line_2: { registered: '3 to 8 fewer ill in 100, smaller than the uncertainty of the rate', middle: r1(q(G, .5)), tenth: r1(q(G, .1)), ninetieth: r1(q(G, .9)), in_3_to_8: pct(table, z => z.gain >= 3 && z.gain <= 8), under_2: pct(table, z => z.gain < 2), above_12: pct(table, z => z.gain > 12), typical_interval: [r1(q(table.map(z => z.lo), .5)), r1(q(table.map(z => z.hi), .5))], interval_reaches_under_2: pct(table, z => z.lo < 2), typical_rate_interval_width: r1(q(table.map(z => z.ill_hi - z.ill_lo), .5)), gain_smaller_than_rate_interval: pct(table, z => z.gain < z.ill_hi - z.ill_lo), bank_middle: r1(q(table.map(z => z.bank_gain), .5)), army_middle: r1(q(armyRows.map(z => z.army_gain), .5)) },
  line_3: { registered: 'on the way beats an extra night at the high bed', routes: straight.length, on_the_way_better: straight.filter(z => z.on_the_way > z.extra_at_first_bed + .05).length, equal: straight.filter(z => z.equal).length, middle_gain_on_the_way: r1(q(straight.map(z => z.on_the_way), .5)), middle_gain_at_first_bed: r1(q(straight.map(z => z.extra_at_first_bed), .5)), first_bed_is_the_worst_night: straight.filter(z => z.extra_at_first_bed < .05).length, and_there_on_the_way_better: straight.filter(z => z.extra_at_first_bed < .05 && z.on_the_way > .05).length, all_nights_added_up: straight.filter(z => z.nights[0] > z.nights[1]).length, bank: straight.filter(z => z.bank[0] > z.bank[1] + .05).length, bank_equal: straight.filter(z => Math.abs(z.bank[0] - z.bank[1]) <= .05).length },
  curves: { fitted_mean_error_on_held_out: mainErr, bank_mean_error_on_held_out: bankErr, bank: Object.fromEntries(Object.entries(bank.centre).map(([k, v]) => [k, +v.toPrecision(3)])), best_place_agrees: pct(table, z => z.best === z.bank_best) },
  trials, rows: table.map(({ votes, ...z }) => z),
};
// How big a trial would have to be to see the middle gain: two equal groups, 8 chances in 10 to find it, 5% false alarms.
const p1 = q(table.map(z => z.ill), .5) / 100, p2 = p1 - q(G, .5) / 100, each = Math.ceil(7.849 * (p1 * (1 - p1) + p2 * (1 - p2)) / (p1 - p2) ** 2);
out.trial_needed = { without: r1(100 * p1), with: r1(100 * p2), people_in_each_group: each };
const number = (id, value, unit, say) => writeFileSync(new URL(`data/numbers/${id}.json`, root), JSON.stringify({ id, kind: 'computed', value, unit, say, script: 'scripts/frontier.mjs' }, null, 1) + '\n');
number('spare-night-routes', table.length, 'routes', `${table.length} published routes`);
number('spare-night-before-largest-jump', out.line_1.share, 'per 100 routes', `${out.line_1.share} in 100 routes`);
number('spare-night-gain', out.line_2.middle, 'people per 100', `about ${Math.round(out.line_2.middle)} fewer ill in 100`);
number('spare-night-trial-size', each, 'people in each group', `about ${Math.round(each / 100) * 100} people in each group`);
writeFileSync(new URL('validation/frontier-results.json', root), JSON.stringify(out, null, 1).replace(/\[\n\s+("[^"]*"|[-\d.]+),\n\s+([-\d.]+)(?:,\n\s+([-\d.]+))?\n\s+\]/g, (_, a, b, c) => `[${a}, ${b}${c ? ', ' + c : ''}]`) + '\n');
const { rows, ...short } = out; console.log(JSON.stringify(short, null, 1));
