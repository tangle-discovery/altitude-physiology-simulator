// Which side of the split a source falls on. Rule in validation/ILLNESS-SPLIT.md, written before any fit.
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
export const STAGING = ['beidleman-2018', 'beidleman-2009', 'staab-2021', 'bloch-2009', 'purkayastha-1995', 'evans-1976', 'beidleman-2019'];
export function side(source) {
  if (STAGING.includes(source)) return 'held-out';
  return createHash('sha256').update(source).digest()[0] % 10 < 3 ? 'held-out' : 'fit';
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ask = process.argv.slice(2);
  if (ask.length) { for (const s of ask) console.log(s, side(s)); }
  else {
    const dir = new URL('../data/studies/', import.meta.url); let bad = 0, n = 0;
    for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
      const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
      if (d.use !== 'fit' && d.use !== 'held-out') continue; n++;
      if (d.use !== side(d.source)) { bad++; console.log(`${f}: says "${d.use}", the rule says "${side(d.source)}"`); }
    }
    console.log(`${n} study arms checked against the split rule, ${bad} disagree`); process.exitCode = bad ? 1 : 0;
  }
}
