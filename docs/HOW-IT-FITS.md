# How it fits together

One sentence we build around: **Drag each night's bed up the mountain and watch the sleeper's breathing come apart.**

Everything a visitor sees comes from three places: the **engine** (computes a body), the **data** (small files, one per item) and the **page source** (`src/`), which `node scripts/build.mjs` folds into one file, `page/index.html`.

No npm packages. Node 18 or newer is all a rebuild needs. Pictures are baked by Blender scripts in `art/` and the baked files are committed, so nobody needs Blender to rebuild the page.

## The engine (`engine/`)

Plain ES modules, no dependencies, no DOM, same answer every time (seeded). Works in Node and in a browser. Import `engine/index.js`.

```js
pressure(altM)                      // barometric pressure, mmHg
person(overrides)                   // a healthy adult; every field has a default and a spread
simulateTrip(trip, who)             // trip = {home: 200, nights: [{alt: 2800, name: 'Lodge'}, ...], hoursUp: 6}
  // -> { hours: [Hour], nights: [Night] }
  // Hour  = {t, alt, PB, PIO2, PAO2, PaO2, PaCO2, SaO2, pH, HCO3, VE, Hb, asleep}   t in hours since leaving home; gases mmHg; SaO2 in %, VE L/min, Hb g/dL
  // Night = {i, alt, spo2Mean, spo2Low, stopsPerHour, cycle, pctPeriodic, awake: {SaO2, PaO2, PaCO2, pH, HCO3, VE, Hb}, state}
breathe(night, seconds, {dt, seed}) // -> {dt, n, vol, flow, spo2, paco2} Float32Arrays. vol = litres above resting lung volume. spo2 = what a finger probe shows (delayed)
weave(night, {rows, secondsPerRow, seed}) // -> {rows: [{vol, spo2}], ...} samples spread across the eight hours, for drawing a night
crowd(trip, n, seed)                // n healthy people drawn from the measured spread -> [{who, nights}]
illness(trip)                       // -> {perHundred, lo, hi, inside, why, basis: [source ids]}  acute mountain sickness, from published rates, never for one person
spareNight(trip)                    // -> [{insertAt, alt, perHundred, lo, hi, spo2Gain}] best first: where one extra night does most
bloodColour(sat, {hb, mm})          // -> [r,g,b] 0..255, computed from the absorption spectra of haemoglobin
```

Speed budget: `simulateTrip` for 14 nights under 6 ms, `breathe` 60 s under 3 ms, `weave` for one night under 6 ms on a laptop, because the page calls them while a finger is dragging.

## The data (`data/`)

One small JSON file per item. File name = `id` + `.json`. `node scripts/check-data.mjs` says in words what is wrong with a file.

`data/sources/<id>.json`, id like `rojas-camayo-2018`:

```json
{ "id": "rojas-camayo-2018", "cite": "Rojas-Camayo 2018, Thorax", "title": "...", "year": 2018, "link": "https://doi.org/...",
  "design": "cross-sectional survey", "n": 6289, "who": "healthy residents of Peru, 0 to 5100 m", "found": "one plain sentence with the numbers",
  "read": "full text" }
```

`read` is `full text`, `abstract` or `secondary` (then say in `found` through whom). Never cite what you did not open. `n` may be `null` only with a reason in `who`.

Text fields in any item may carry marked claims, so every number says what it is:

- `[[p:rojas-camayo-2018|87%]]` published, with the source id
- `[[n:some-number-id]]` pulls a value from `data/numbers/some-number-id.json`, which holds `{ "id", "kind": "computed"|"measured"|"assumed", "value", "unit", "say", "script" or "why", "settle", "tolerance" }`

`sources.csv`, `answers.json` and `knowledge.md` are written by `node scripts/build.mjs` from these small files. Do not edit them by hand.

Item shapes:

- `data/trips/<id>.json`: `{id, name, home, nights: [{name, alt}], hoursUp, note, sources}` heights in metres
- `data/conditions/<id>.json`: `{id, name, asked, short, known: [text], unknown: [text], ask: [text], go_down: [text], sources, left_out}`; `short` is at most 45 words
- `data/measures/<id>.json`: what trials found: `{id, name, kind: "habit"|"medicine"|"device"|"remedy", short, compared_with, effect: {per100_without, per100_with, lo, hi, n, trials, lasted}, harms, who_left_out, belief, sources}`. No doses for the reader.
- `data/signs/<id>.json`: `{id, name, of: "ams"|"hace"|"hape"|"other", plain, test, first_hours: [from, to], do_now, sources}`
- `data/knowledge/<id>.json`: the knowledge that is not in the leaflet: `{id, say, why, when: {place: "night"|"trip"|"sick"|"lung"|"blood"|"brain"|"kidney"|"people"|"check", min_alt, night}, kind: "craft"|"mistake"|"feel"|"dispute"|"cue"|"wish", sources}`; `say` is at most 40 words
- `data/answers/<id>.json`: `{id, q, a, sources, place}`; `a` at most 60 words, `q` in the words people type, `place` an anchor on the page
- `data/studies/<id>.json`: one row per study arm of illness rates: `{id, source, place, arrive_from, nights_before: [alts], sleep_alt, day_alt, n, ill, rate, score, cutoff, how_up, metres_per_night, medicine, use: "fit"|"held-out", notes}`

## Voice

Everyday words, active verbs, second person. Short. Metres first, feet on request. No em dashes. Never diagnose the reader, never set a dose, never blame. Say when a finding is one small study. Say "nobody has studied this" when that is true, and how far we looked.

## The page (`src/`)

The page is one night on the mountain told by the clock. `src/page.html` is the frame. Every hour is one file, `data/hours/<id>.json`: `{id, order, clock, light, title, lead, part, knows, after, deeper, sources}`. `light` sets the colours (dusk, night, dawn, day, stone).

A **part** is one JavaScript file in `src/parts/` that draws one thing and follows the visitor's trip:

```js
// src/parts/kidney.js  (its styles may sit beside it in src/parts/kidney.css, every class starting with .kidney)
export function kidney(el, ctx) {
  ctx.store.on((s, why) => {            // called at once and after every change, at most once per frame
    const sim = ctx.engine.simulateTrip(s.trip, s.who);   // s = {trip, night, who, feet, sound}
    el.querySelector('p').textContent = ctx.height(s.trip.nights[s.night].alt);
  });
}
```

`ctx` = `{engine, data, art, store, rich(text), cites(ids), height(metres), esc, still}`. `ctx.art['body.webp']` is the data address of a picture in `art/baked/`; json files there arrive parsed. `ctx.still` is true when the visitor asked for less motion. `store.set({night: 2})` changes the trip for everybody.

Colours: signpost yellow means "you can move this" and nothing else. Blood colour (from `engine.bloodColour`) means oxygen and nothing else. Everything else is night, snow, stone and lamplight. Type: Plate (Old Standard) for titles and labels, Sign (Hind) for reading and numbers.
