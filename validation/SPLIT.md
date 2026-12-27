# Validation split for the physiology engine

Written 2026-12-24, before `validation/run.mjs` was first run against the
held-out rows. This file fixes which outside measurements the engine was
allowed to be shaped against ("tuned") and which were set aside to test it
("held-out"). It covers the physiology engine only (`engine/atmosphere,
blood, lung, breathing, kidney, bloodvolume, night, colour, crowd, index`).
Illness has its own split in `validation/ILLNESS-SPLIT.md`.

## Honest note on sequence

The plan called for separating the studies before tuning. The engine
constants were in fact set first, against physiological first principles
(the published equations named in `docs/MODEL.md`) and against the tuned
sources below, plus an assumed pattern of breathing pauses across successive nights. The held-out sources listed here were deliberately NOT consulted while
choosing any constant: their numbers were read only when writing this file
and `run.mjs`. So the held-out rows are a genuine out-of-sample test, and
this file is committed before those rows are scored. Where a held-out source
happens to sit near a tuned one (e.g. 3,800 m tuned, 5,260 m held-out) that
is noted.

## Tuned (the engine was allowed to see these while being built)

- **tymko-2021** - arterial PaCO2, bicarbonate, pH at 1,045 m and days 2/9
  at 3,800 m. Used to set the kidney compensation slope and its time course,
  and to check the awake steady state at a moderate altitude.
- **nussbaumer-2012** - apnea-hypopnea index 60.9/h on the first night at
  4,559 m. Used as the anchor for the rate of nighttime breathing pauses.
- Sea-level resting values (PaCO2 ~40, pH ~7.40, bicarbonate ~24.4, SaO2
  ~97.5): textbook resting physiology, used to fix the sea-level operating
  point. (Matches tymko-2021 day 0.)
- Context only, read while building but not giving single numbers to fit:
  Latshang 2013 and Kohler 2008 (periodic breathing at 1,600-3,450 m),
  Bird 2021 (3,800 m blood gas). Listed for honesty; not scored as rows.

## Held-out (never consulted while choosing a constant; scored out-of-sample)

The test calls for at least four held-out predictions, including one of
cycle length by height and one resident / long-term or night study. Whole
sources are held out, not single points within a tuned source.

1. **grocott-2009** - arterial PaO2, PaCO2 at 8,400 m on Everest (extreme;
   engine flags this `beyond` 5,500 m).
2. **subudhi-2014 (AltitudeOmics)** - arterial PaO2, PaCO2 acute and at day
   16 at 5,260 m. Above the tuned altitudes.
3. **west-1983** - summit alveolar PO2/PCO2 at 8,848 m (extreme; `beyond`).
4. **bloch-2010** - nocturnal SpO2, cycle count and cycle length at 6,850 m
   (night study + cycle length by height; `beyond`).
5. **salvaggio-1998** - periodic-breathing cycle length at 5,050 m (cycle
   length by height).
6. **waggener-1984** - periodic-breathing cycle time across 2,438-4,267 m
   (cycle length by height).
7. **rojas-camayo-2018** - resident median SpO2 at 15 altitudes to 5,100 m
   (resident / long-term study).
8. **fischer-2026** - meta-analysis rate of PaO2 rise per day of
   acclimatization (held-out check on the acclimatization slope).

## Height bands used in the scoring

- low: < 3,000 m
- mid: 3,000-4,500 m
- high: 4,500-5,500 m
- beyond: > 5,500 m (extrapolation; reported separately, never averaged in
  as if it were checked)
