// atmosphere.js -- air pressure and the gas that reaches the alveoli.
// Pure functions, no state, same answer every time.
//
// Every constant below says its source and whether it is published or assumed.

// Saturated water-vapour pressure in the airways at a body core of 37 C.
// 47 mmHg. PUBLISHED, a textbook constant (West, Respiratory Physiology,
// the essentials); follows from the Antoine/Buck vapour curve at 37 C.
export const PH2O = 47; // mmHg

// Fraction of oxygen in dry air, 20.95%. PUBLISHED (standard dry-air
// composition; the troposphere is well mixed, so this holds to the summit
// of Everest -- only the total pressure falls).
export const FIO2 = 0.2095;

// West model-atmosphere equation for barometric pressure by altitude.
//   PB(mmHg) = exp(6.63268 - 0.1112 h - 0.00149 h^2),  h = altitude in km.
// PUBLISHED: West JB, "Prediction of barometric pressures at high altitude
// with the use of model atmospheres", J Appl Physiol 1996;81(4):1850-4.
// West fitted it so the pressure at altitude matches the real (warm,
// tall) tropical/sub-tropical atmosphere rather than the colder ICAO
// standard atmosphere, which underestimates pressure up high. It returns
// 760 mmHg at the sea surface and ~253 mmHg at the Everest summit (8848 m),
// the value measured on the mountain.
export function pressure(altM) {
  const h = altM / 1000;
  return Math.exp(6.63268 - 0.1112 * h - 0.00149 * h * h);
}

// Inspired PO2: oxygen pressure of fully humidified gas in the trachea,
// before any gas exchange. PIO2 = FIO2 * (PB - PH2O). PUBLISHED relation.
export function inspiredPO2(altM, fio2 = FIO2) {
  return fio2 * (pressure(altM) - PH2O);
}

// Altitude (m) for a given barometric pressure, by inverting the West model.
// Handy when a source reports PB rather than metres (chamber studies do).
export function altitudeForPB(pb) {
  // solve 6.63268 - 0.1112 h - 0.00149 h^2 = ln(pb)
  const c = 6.63268 - Math.log(pb);
  // 0.00149 h^2 + 0.1112 h - c = 0
  const a = 0.00149, b = 0.1112;
  const h = (-b + Math.sqrt(b * b + 4 * a * c)) / (2 * a);
  return h * 1000;
}
