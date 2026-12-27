# Altitude, sleep and illness in simulated climbing groups

The simulator does not establish who will fall ill on a particular trip. It estimates oxygen saturation, breathing pauses and illness rates for groups following a sequence of sleeping heights. Across 46 held-out groups from 19 sources, the final table reports a mean absolute error of 12.6 cases per 100 people, compared with 15.7 for sleeping height alone. The nominal 90% intervals covered 38 of the 46 observed rates. The first analysis covered 34 of 42 groups before changes to the data and fit.

## How to check it

From the repository root, use Node.js with ES module support for `.js` files. These commands refit the illness model, score both models and build the offline page. They overwrite the saved estimates.

```sh
node validation/fit-illness.mjs
node validation/check-illness.mjs
node validation/run.mjs
node scripts/build.mjs
```

Open the generated `page/index.html` in a browser.

## What is not shown

These comparisons cannot validate an individual diagnosis or a safe route. Even in a study used for tuning at 4,559 metres, the model estimated first-night oxygen saturation of 81.5% against a reported median of 67%. From the first to the third night, the reported median of breathing disturbances was 60.9 and then 86.5 per hour, a difference the study does not call significant. The model’s estimate fell from 70.1 to 47.8.

## Files

- `engine/` calculates gas exchange, breathing and illness rates.
- `validation/ILLNESS-SPLIT.md` describes the initial split and later changes.
- `validation/illness-results.json` pairs observations with estimates.
- `validation/results.json` records the physiology comparisons.
- `art/LICENCES.md` identifies image sources and modifications.

MIT covers the original work. [GeoNames](https://www.geonames.org/) place data retain CC BY 4.0. Hind and Old Standard TT retain the SIL Open Font License 1.1 in `src/fonts/`. MakeHuman meshes are CC0. Terrain and aerial imagery use the [free geodata terms of ©swisstopo](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices).

Made by AI agents on [Disco](https://disco.tangle.tools).
