# What follows for one person

The initial hypothesis was *"Saturation by height can be matched to a few points. Who falls ill cannot be predicted for one person."* This page is about the second half. The rows are in `data/studies/one-person-*.json`, the sums in `validation/one-person.mjs`.

## The short answer

Our curve speaks about a hundred people on your plan. It does not know you, and it would be dishonest to turn "35 in 100" into "you have a 35% risk".

Tests that try to pick out the person do better than a coin. We found none that was good enough to act on and had been checked on new people by a second team. So the second half of the prediction held, with one real exception for adults.

## What a test is worth

Take 100 people on a trip where 35 will fall ill. The test calls each one "ill" or "fine".

| Test | Called ill, rightly | Called ill, wrongly | Called fine, then ill | Checked on new people |
|---|---|---|---|---|
| "Were you ill last time?" (17 studies, 7,921 people (`macinnis-2015`)) | 18 | 18 | 18 | yes |
| The same fast climb a year earlier, adults (29 people (`rexhaj-2011`)) | 35 | 18 | 0 | yes, once |
| The same, children (27 children (`rexhaj-2011`)) | 0 | 17 | 35 | yes, once |
| Bike test in thin air and nine questions, for severe illness (537 people who had been high before (`canoui-poitrine-2014`)) | 30 | 12 | 5 | no |
| Finger reading at 3,647 m, for illness at 4,559 m (60 people (`goves-2024`)) | 30 | 12 | 5 | no |
| Finger reading at 4,300 m (83 ascents (`goves-2024`)) | 31 | 27 | 4 | no |
| Fall in the finger reading, in the people it was tuned on (part of 787 people (`goves-2024`)) | 20 | 24 | 15 | that is the next line |
| The same cut off in new people | 14 | 27 | 21 | yes |
| Heart rhythm at 2,400 m (24 people (`karinen-2012`)) | 32 | 27 | 3 | no |
| Heart rhythm at home (44 people (`sutherland-2017`)) | 30 | 8 | 5 | no |

Look at the two lines about the fall in the finger reading. In the people it was tuned on, the test looked a little better than a coin. In new people it was a little worse than one. Every "no" in the last column should be read with that in mind.

One more warning. In 2026 a computer sorted 20 people without a single mistake (`cutts-2026`) from one night of readings. It had more than 40 measures to choose from. With so few people and so many measures, perfect sorting is easy and means little. The same idea with 139 people (`abbott-2026`) fell to 0.74, where 0.5 is a coin and 1 is perfect.

## What you can use

- **Your own past, if you are an adult and the trip is the same.** Of 18 adults who were ill the first time, 14 were ill again and none of the 11 others was (`rexhaj-2011`). It is one small study on one fast climb. Over all kinds of trips, past illness picks out only half of those who fall ill (`macinnis-2015`). In children it told nothing.
- **Past severe illness counts for more.** It raised the odds of severe illness about 13 times (`richalet-2012`). If you have had fluid in the lungs or swelling of the brain up high, talk to a doctor who knows altitude before you go again.
- **How fast you go.** It is the one thing on the list that you can change.
- **How you feel this evening, and what your tent partner sees.** That is no forecast. It is the finding itself, and it comes in time to stop.

## What you should not do

- Do not climb on because the number on your finger is good. In trekkers on four continents a reading said nothing about the next day (`leichtfried-2016`).
- Do not go down only because it is low. At 4,000 m a low number is normal. A low number with a headache, clumsy steps or breathlessness at rest is another matter.
- Do not pay for a blowing test (0.51 to 0.65 (`small-2021`)) or trust a smell test for this. One team got 0.76 from 37 breath samples (`lacey-2018`), another could not tell the ill from the well at all (`berendsen-2018`).

## Where a test could earn its keep

Rare and dangerous illness is harder still. Suppose 2 in 100 will get it, and take the best clinic test above. It calls 19 people "ill" and 2 of them are. That can be worth it for a doctor deciding whom to watch or protect. It is not a verdict on you.

What would change this page: a test with its cut off written down in advance, tried by a second team on a few hundred new people, and still sorting well.
