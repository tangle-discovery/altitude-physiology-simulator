// engine/test.mjs -- invariants that must hold if the physics is right.
// Run: node engine/test.mjs   (no packages; exits non-zero on any failure)
//
// These are not regression snapshots; each one asserts a physiological fact,
// so breaking the physics (wrong pressure law, flat dissociation curve, no
// acclimatisation, no periodic breathing) makes a test fail. See the bottom
// of the file for how to prove that by hand.

import { pressure, inspiredPO2, person, simulateTrip, breathe, bloodColour } from './index.js';
import { saturation, p50, o2content } from './blood.js';
import { steadyState, homeBaseline } from './breathing.js';
import { haemoglobin } from './bloodvolume.js';

let pass = 0, fail = 0;
function ok(name, cond, extra = '') {
  if (cond) { pass++; } else { fail++; console.log('  FAIL: ' + name + (extra ? '  [' + extra + ']' : '')); }
}
function near(a, b, tol) { return Math.abs(a - b) <= tol; }

const who = person();
const base = homeBaseline(who);
const awake = (alt, day) => steadyState(alt, day, who, { hb: haemoglobin(alt, day, { hb0: who.hb0, hct0: who.hct0 }), asleep: false, ...base });

// 1. Atmosphere: West 1996 anchors and monotonic fall.
ok('PB at sea level ~760', near(pressure(0), 760, 6), pressure(0).toFixed(1));
ok('PB on Everest ~253', near(pressure(8848), 253, 6), pressure(8848).toFixed(1));
ok('PB falls with height', pressure(2000) > pressure(4000) && pressure(4000) > pressure(6000));
ok('inspired PO2 below ambient oxygen share', inspiredPO2(0) < 0.2095 * 760 && inspiredPO2(0) > 140);

// 2. Dissociation curve: sigmoid, right P50, monotonic. saturation() is in %.
ok('SaO2 high at PaO2 100', saturation(100) > 96 && saturation(100) <= 100, saturation(100).toFixed(1));
ok('SaO2 ~ 50% near P50', near(saturation(p50()), 50, 2), saturation(p50()).toFixed(1));
ok('standard P50 ~ 26.9', near(p50(), 26.9, 1.2), p50().toFixed(2));
ok('curve is monotonic', saturation(30) < saturation(40) && saturation(40) < saturation(60));
ok('O2 content rises with saturation', o2content(95, 15) > o2content(40, 15), o2content(95, 15).toFixed(1) + ' vs ' + o2content(40, 15).toFixed(1));

// 3. Sea-level resting operating point.
const sl = awake(0, 1);
ok('sea-level PaCO2 ~40', near(sl.PaCO2, 40, 2.5), sl.PaCO2.toFixed(1));
ok('sea-level pH ~7.40', near(sl.pH, 7.40, 0.03), sl.pH.toFixed(3));
ok('sea-level SaO2 ~97-98', sl.SaO2 > 96 && sl.SaO2 < 99, sl.SaO2.toFixed(1));

// 4. Altitude lowers oxygen and (via hyperventilation) CO2.
const a4 = awake(4300, 1);
ok('altitude lowers PaO2', a4.PaO2 < sl.PaO2 - 30);
ok('altitude lowers SaO2', a4.SaO2 < sl.SaO2 - 5);
ok('altitude lowers PaCO2 (hyperventilation)', a4.PaCO2 < sl.PaCO2 - 3);
ok('altitude raises pH (alkalosis) on day 1', a4.pH > sl.pH);

// 5. Acclimatisation: bicarbonate and PaCO2 fall over days at one altitude.
const trip = simulateTrip({ nights: Array.from({ length: 7 }, () => ({ alt: 4300 })) }, person());
const n1 = trip.nights[0].awake, n7 = trip.nights[6].awake;
ok('bicarbonate falls over a week', n7.HCO3 < n1.HCO3 - 2, n1.HCO3 + '->' + n7.HCO3);
ok('PaCO2 falls over a week', n7.PaCO2 < n1.PaCO2 - 2);
ok('SaO2 improves over a week', n7.SaO2 > n1.SaO2 + 1);

// 6. Periodic breathing emerges and rises with altitude.
const stops = (alt) => simulateTrip({ nights: [{ alt }] }, person()).nights[0].stopsPerHour;
ok('little periodic breathing at 1500 m', stops(1500) < 8, String(stops(1500)));
ok('periodic breathing rises with altitude', stops(3000) < stops(4000) && stops(4000) < stops(5000),
  [stops(3000), stops(4000), stops(5000)].join(','));
ok('a real cycle length emerges (10-45 s)', (() => { const c = simulateTrip({ nights: [{ alt: 4500 }] }, person()).nights[0].cycle; return c > 10 && c < 45; })());

// 7. breathe() returns the time course with pauses high up.
const night = simulateTrip({ nights: [{ alt: 4800 }] }, person()).nights[0];
const b = breathe(night, 120, { dt: 0.25, seed: 5 });
ok('breathe returns arrays of the right length', b.n === b.flow.length && b.n === b.spo2.length && b.n > 0);
let lowFlow = 0; for (let i = 0; i < b.n; i++) if (Math.abs(b.flow[i]) < 0.05) lowFlow++;
ok('breathe has pauses high up', lowFlow > 0);

// 8. beyond flag marks extrapolation above 5500 m.
ok('beyond false at 5000 m', simulateTrip({ nights: [{ alt: 5000 }] }, person()).beyond === false);
ok('beyond true at 6000 m', simulateTrip({ nights: [{ alt: 6000 }] }, person()).beyond === true);

// 9. Blood colour: three sRGB bytes, redder when oxygenated.
const red = bloodColour(0.99), plum = bloodColour(0.4);
ok('colour is 3 bytes in range', red.length === 3 && red.every((c) => c >= 0 && c <= 255));
ok('oxygenated blood is redder', red[0] >= plum[0] && plum[2] >= red[2]);

console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

// To prove these bite: in engine/atmosphere.js flip the pressure sign (e.g.
// make the h term positive), or in engine/night.js set LGC very high so the
// loop never oscillates, run this file, watch the relevant tests fail, then
// revert. Demonstrated once during development; the break is not committed.
