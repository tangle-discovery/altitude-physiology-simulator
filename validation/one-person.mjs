// What a published test is worth to one person. Reads data/studies/one-person-*.json, prints a table for a trip where 35 in 100 fall ill.
//   node validation/one-person.mjs [ill in 100]
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('../data/studies/', import.meta.url), base = +(process.argv[2] ?? 35), r = Math.round;
const rows = readdirSync(dir).filter(f => f.startsWith('one-person-')).map(f => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
for (const d of rows) {
  const c = d.caught_of_100_ill, w = d.cleared_of_100_well; if (c === null) { console.log(d.id.slice(11).padEnd(22), 'area', d.area_under_curve ?? 'not on file'); continue; }
  const flagged = base * c / 100 + (100 - base) * (100 - w) / 100, right = base * c / 100, missed = base - right;
  console.log(d.id.slice(11).padEnd(22), `caught ${c} cleared ${w}`, `| of 100 people ${r(flagged)} are told "ill": ${r(right)} rightly, ${r(flagged - right)} wrongly; ${r(missed)} ill people are told "fine" | told ill: ${r(100 * right / flagged)} in 100, told fine: ${r(100 * missed / (100 - flagged))} in 100`);
}
