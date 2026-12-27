# Which studies tune the illness model, and which only judge it

Written 2026-12-24, before any illness curve had been fitted and before the fit script existed. The original commit history is unavailable in this copy.

**The rule.** A whole source is either `fit` or `held-out`. Never one arm of a study on each side, because arms of one study share their place, season, questionnaire and people, and agreement with a sister arm is empty.

1. **Staging trials are held out by name.** Any study that sent comparable people to the same height by plans that differ only in the nights on the way, by design, is held out, because the question in `frontier.md` must be tested against trials the model never saw. Known at this point: Beidleman 2018 (2 days at 2,500, 3,000 or 3,500 m, then 4,300 m), Beidleman 2009 (6 days at 2,200 m), Staab 2021 (same trial as Beidleman 2018), Bloch 2009 (Muztagh Ata, 15 or 19 days), Purkayastha 1995 (road or air to 3,500 m), Evans 1976 (staging and acetazolamide). Any staging trial found later joins this list.
2. **Observational studies that compare fast and slow parties** (for example Schneider 2002 at the Capanna Margherita, or flying against walking in to the Everest region) follow rule 3 like everybody else. Without some of them a model would have nothing to learn about nights on the way.
3. **Everything else is decided by a hash, not by us.** Take the SHA-256 of the source id (the file name in `data/sources/`, for example `honigman-1993`). If the first byte modulo 10 is 0, 1 or 2, the source is held out. Otherwise it is used for fitting. Sources added later follow the same rule, so nobody can steer a late arrival.

`node validation/split.mjs <source-id>` prints the side a source falls on. `node validation/split.mjs` checks every file in `data/studies/` against the rule and fails when one disagrees.

**Arms that are listed but not scored by the model** carry `"use": "not-used"` and a reason (`why_not`): patients who came to a clinic because they felt ill, mean scores without a count, groups on medicine, exposure to oxygen-poor air at normal pressure, and people who live high. They are shown in the table because a reader should see them.

**What will count as a hit.** For each held-out arm: the published rate lies inside the model's 90% prediction interval, which includes the spread between studies and the chance spread of an arm that size. We also report the mean absolute error in people per 100, next to the error of two plain rivals: one flat average for everybody, and a line through sleeping height alone.

## Changes after the first look, 24 December 2026

The model was scored once on the 42 held-out arms before any of what follows. That first score is kept as it was in `validation/illness-results-first-look.json`: 34 of 42 inside the 90% interval, mean error 12.7 per 100.

- **Kilimanjaro, Jackson 2010 (`fit`).** We had only the summary and one pooled row at 4,730 m. We then found the whole paper in the library of its Tanzanian university. The pooled row is now three rows: Marangu without a rest day (28 of 67), Marangu with one (38 of 82), Rongai (19 of 40). They were asked in the late afternoon, not in the morning. The source stays on the side the rule gave it.
- **Beidleman 2019 (`held-out`).** The hash alone would say `fit`. It is a pool of staging trials, so rule 1 comes first and it joins the staging list. Four rows that we did not have yet are taken from its table 2. Rows that repeat trials we already list are left out.
- **Lawrence 2016 and Eigenberger 2014 (`not-used`).** Nearly everybody was on acetazolamide.
- The curve kept its form. Nothing was changed because of a miss on a held-out arm.

## Score after those changes

- **Held out: 46 arms from 19 sources, 8,149 people.** 38 of 46 (83%) lie inside the 90% interval, so the interval is a little too narrow. Mean error 12.6 people per 100, against 15.7 for a line through sleeping height and 20.0 for one average for everybody. Within a study, the order of two groups came out right in 59 of 65 pairs. The interval is wide: 47 points on average.
- **Half of the eight misses come from one Alpine study of 2023**, whose climbers were ill about half as often as the curve expects. Two more are soldiers and workers flown to about 3,700 m, ill nearly twice as often as expected.
- **Among the fitted arms, leaving out one source at a time:** 52 of 60 (87%) inside, mean error 11.6 (`validation/leave-one-out.mjs`).
- We did not widen the interval to catch the misses. A reader should take the 90% as roughly 85%.
- **A second curve** in which nights are banked and never fade was fitted to the same arms. On the held-out arms it did worse, 14.0 against 12.6.
