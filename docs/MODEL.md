# The physiology engine, in one page

What it does: take a height and how many nights you have spent climbing, and
work out, from physiology rather than a lookup table, what the air does to a
body - the oxygen in the blood, the acid balance, and how the breathing comes
apart at night. Every number is computed from published equations; the
constants each carry a comment in the code saying where they come from and
whether they are published or assumed. Pure and seeded: the same inputs give
the same answer, in Node or the browser.

## The chain of steps

1. **Air pressure** falls with height. West's 1996 fit:
   `PB = exp(6.63268 - 0.1112 h - 0.00149 h^2)` mmHg, `h` in km (760 at sea
   level, ~253 on Everest). Inspired oxygen `PIO2 = 0.2095 (PB - 47)`.
   (`engine/atmosphere.js`)
2. **Gas in the lung.** The alveolar gas equation gives alveolar oxygen
   `PAO2 = PIO2 - PACO2/R + a small term`; carbon dioxide `PACO2` comes out of
   the ventilation that the control loop settles on. (`engine/lung.js`)
3. **Oxygen onto haemoglobin.** Severinghaus' 1979 dissociation curve,
   `SO2 = 1/(23400/(P^3+150P)+1)`, shifted for pH (Bohr), temperature and
   2,3-DPG by moving the half-saturation point P50. Oxygen content
   `CaO2 = 1.34 Hb SaO2 + 0.003 PaO2`. (`engine/blood.js`)
4. **Why arterial oxygen is below alveolar.** A venous-admixture shunt
   (Berggren) plus a diffusion limit (Piiper-Scheid): the diffusion gap grows
   where the content curve is steep, so it only bites high up. (`engine/lung.js`)
5. **How hard you breathe.** A central drive from CO2 above a threshold plus a
   peripheral (carotid) drive that multiplies a hypoxic term (a
   Lloyd-Cunningham hyperbola in PaO2) by an acid term; alkaline blood holds
   the acute response back. The gain rises over days (ventilatory
   acclimatisation). Ventilation is solved by bisection on PaCO2 until drive
   meets demand (`VE = 863 VCO2 / ((1 - VD/VT) PaCO2)`). (`engine/breathing.js`)
6. **The kidney.** Bicarbonate falls to compensate the respiratory alkalosis,
   fast over the first days then slower; pH from Henderson-Hasselbalch
   (`pH = 6.1 + log10(HCO3/(0.03 PaCO2))`). Acetazolamide lowers bicarbonate.
   (`engine/kidney.js`)
7. **Blood over time.** Plasma volume drops within days; red-cell mass builds
   over weeks; the two combine into the night's haemoglobin.
   (`engine/bloodvolume.js`)
8. **The night.** Periodic breathing is *emergent*, not scripted. A delayed
   feedback loop (Khoo 1982) integrates the lung gas stores while the
   controller reacts to blood gases it sees a circulation-time late (~7 s). The
   loop gain is computed at the operating point; a logistic in that gain sets
   the share of the night that oscillates, and the cycle length and the pauses
   fall out of the delay and the stores - we never set them. `breathe()`
   returns the real time course, pauses and all. (`engine/night.js`)
9. **The colour of the blood** comes from Prahl's molar absorption spectra
   through the CIE 1931 observer and D65 to sRGB, so it shifts from scarlet to
   plum as oxygen falls. (`engine/colour.js`)
10. **A crowd** draws people with scattered hypoxic response, CO2 response,
    shunt, age and haemoglobin (lognormal / normal). (`engine/crowd.js`)

## What goes in

A height (m) and a night count per night of the trip; optionally a `person`
(sex, age, haemoglobin, hypoxic and CO2 sensitivity, shunt, whether they live
high, whether they take acetazolamide). Defaults are a median healthy
lowlander.

## What it matches, and how we know

`validation/run.mjs` scores the engine against outside measurements and writes
`validation/results.json`. The split (`validation/SPLIT.md`) was fixed before
scoring.

- **Tuned** (the engine was allowed to see these): arterial PaCO2 / bicarbonate
  / pH time course at 3,800 m (`tymko-2021`); the first-night apnea rate at
  4,559 m as the anchor (`nussbaumer-2012`); sea-level resting values.
- **Held-out** (set aside, scored out-of-sample): arterial gases at 5,260 m
  (`subudhi-2014`) and 8,400 m (`grocott-2009`), summit alveolar gases
  (`west-1983`), nocturnal oxygen and cycle count at 6,850 m (`bloch-2010`),
  cycle length at 5,050 m (`salvaggio-1998`) and across 2,438-4,267 m
  (`waggener-1984`), resident oxygen saturation to 5,100 m (`rojas-camayo-2018`),
  and the per-day rate of oxygen recovery (`fischer-2026`).

It does well on acid-base (bicarbonate mean error ~0.5 mM, PaCO2 ~1.8 mmHg),
on the held-out 5,260 m gases, on the acclimatisation rate, and on nocturnal
oxygen at very high altitude. It matches the apnea *frequency* at the anchor.

## Where it breaks

- **Above ~5,500 m it is extrapolation.** The engine flags this (`night.beyond`,
  `trip.beyond`) and the page should say so. It still returns numbers.
- **The summit is the clearest break.** At 8,848 m the real alveolar PCO2 is
  ~7.5 mmHg (`west-1983`); the engine cannot ventilate that hard (its
  ventilation is capped and its drive saturates) and holds PaCO2 near 13. So
  oxygen is roughly right there but the extreme hypocapnia is not.
- **Night breathing eases over nights in the model**, which is right up to
  ~4,500 m but wrong above it, where apneas persist or worsen with
  acclimatisation (`nussbaumer-2012`, `bloch-2010`).
- **The cycle length is held near 28-31 s**, the long edge of the measured
  12-34 s, and does not shorten with height (`waggener-1984`, `salvaggio-1998`).
- **The nocturnal mean oxygen is over-stated at 4,000-5,000 m** compared with
  rapid-ascent field studies (81% vs a measured 67% at 4,559 m) - the engine
  captures the nadir and the event rate better than the night mean.
- **Lifelong residents** sit lower than the engine's acclimatised visitor above
  ~4,000 m; the engine is not a model of chronic highland adaptation.
- Left out on purpose: exercise, cold, real weather, obstructive apnea, the
  failing-heart long Cheyne-Stokes cycle, and illness (covered separately in `engine/illness.js`).
