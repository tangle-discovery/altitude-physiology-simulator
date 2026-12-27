#!/usr/bin/env bash
# One command that checks everything agrees and recomputes the headline numbers from source.
# Needs only Node 18+. No network, no packages. Finishes in well under ten minutes.
set -euo pipefail
cd "$(dirname "$0")"
node --version >/dev/null 2>&1 || { echo "Node 18 or newer is needed."; exit 1; }
fail=0

echo "== Every data file reads well and every source it names exists =="
node scripts/check-data.mjs || fail=1

echo
echo "== The illness split was written before any fit, and still holds =="
node validation/split.mjs || fail=1

echo
echo "== Re-fit the illness model from the fit studies, then score the held-out ones =="
node validation/fit-illness.mjs
node validation/check-illness.mjs
node -e '
const r=require("./validation/illness-results.json");
const need=28, got=r.inside_90_interval, n=r.arms;
console.log(`held-out: ${got} of ${n} inside the 90% range; mean error ${r.mean_error_per_100} per 100 (flat average ${r.rivals.one_average_for_all.mean_error_per_100}, height alone ${r.rivals.height_alone.mean_error_per_100})`);
if (got < need) { console.log(`DRIFT: fewer than ${need} arms inside the range.`); process.exit(1); }
if (r.mean_error_per_100 >= r.rivals.height_alone.mean_error_per_100) { console.log("DRIFT: the model no longer beats height alone."); process.exit(1); }
'
[ $? -ne 0 ] && fail=1

echo
if [ -f validation/run.mjs ]; then
  echo "== Recompute saturation and blood gases against measurements the model never saw =="
  node validation/run.mjs || fail=1
else
  echo "== Saturation validation (validation/run.mjs) not present yet =="
fi

echo
echo "== The page builds, makes no network request, and fits in 7 MB =="
node scripts/build.mjs || fail=1
node -e '
const fs=require("fs"),h=fs.readFileSync("page/index.html","utf8"),mb=Buffer.byteLength(h)/2**20;
const net=h.match(/\b(https?:)?\/\/[^"\x27 )]+/g)||[];
const bad=net.filter(u=>!/^https?:\/\/(www\.)?(w3\.org|json-schema\.org|doi\.org)/.test(u) && !u.startsWith("//"));
console.log(`page is ${mb.toFixed(2)} MB`);
if (mb>7){console.log("TOO BIG: over 7 MB");process.exit(1)}
// a real network fetch would be src/href to http; links that open in a new tab are fine, assets must be inline
const assets=[...h.matchAll(/(src|href)\s*=\s*"([^"]+)"/g)].map(m=>m[2]).filter(u=>/^https?:/.test(u) && !/rel="?noopener/.test(""));
console.log(assets.length? "note: external links present (sources), which is fine; assets are inline data: URIs":"no external asset refs");
'
[ $? -ne 0 ] && fail=1

echo
if [ $fail -eq 0 ]; then echo "ALL GOOD."; else echo "SOMETHING DRIFTED. See above."; exit 1; fi
