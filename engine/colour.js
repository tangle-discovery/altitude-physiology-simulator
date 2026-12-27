// colour.js -- the colour of blood, computed from physics, not picked.
//
// We take the published molar extinction spectra of oxy- and deoxy-
// haemoglobin, mix them by saturation, send white daylight through a thin
// layer of blood by Beer-Lambert, then fold the transmitted spectrum through
// the eye's colour-matching functions to sRGB. Bright arterial blood and dark
// venous blood come out as the reds we know, with the shift toward a duskier,
// bluer red as oxygen falls -- the same cue a clinician reads from a lip.

// Molar extinction coefficients of haemoglobin in water, cm^-1 / (mol/L),
// 380-780 nm at 10 nm. PUBLISHED: compiled by Scott Prahl (omlc.org) from
// W.B. Gratzer (MRC Labs, London) and N. Kollias (Wellman Labs, Harvard).
// Columns: [HbO2, Hb]. To an absorption coefficient: mu_a = 2.303 * e * c/64500
// with c in g/L and 64500 g/mol the molar mass of haemoglobin.
const LAM0 = 380, DLAM = 10;
const EPS = [
  /*380*/[109564, 145232], [167748, 167780], [266232, 223296], [466840, 303956],
  /*420*/[480360, 407560], [246072, 528600], [102580, 413280], [62816, 103292],
  /*460*/[44480, 23388.8], [33209.2, 16156.4], [26629.2, 14550], [23684.4, 16684],
  /*500*/[20932.8, 20862], [20035.2, 25773.6], [24202.4, 31589.6], [39956.8, 39036.4],
  /*540*/[53236, 46592], [43016, 53412], [32613.2, 53788], [44496, 45072],
  /*580*/[50104, 37020], [14400.8, 28324.4], [3200, 14677.2], [1506, 9443.6],
  /*620*/[942, 6509.6], [610, 5148.8], [442, 4345.2], [368, 3750.12],
  /*660*/[319.6, 3226.56], [294, 2795.12], [277.6, 2407.92], [276, 2051.96],
  /*700*/[290, 1794.28], [314, 1540.48], [348, 1325.88], [390, 1102.2],
  /*740*/[446, 1115.88], [518, 1405.24], [586, 1548.52], [650, 1311.88],
  /*780*/[710, 1075.44],
];

// CIE 1931 2-degree colour-matching functions x,y,z at 380-780 nm, 10 nm.
// PUBLISHED standard (CIE 1931).
const CMF = [
  [0.0014, 0.0000, 0.0065], [0.0042, 0.0001, 0.0201], [0.0143, 0.0004, 0.0679],
  [0.0435, 0.0012, 0.2074], [0.1344, 0.0040, 0.6456], [0.2839, 0.0116, 1.3856],
  [0.3483, 0.0230, 1.7471], [0.3362, 0.0380, 1.7721], [0.2908, 0.0600, 1.6692],
  [0.1954, 0.0910, 1.2876], [0.0956, 0.1390, 0.8130], [0.0320, 0.2080, 0.4652],
  [0.0049, 0.3230, 0.2720], [0.0093, 0.5030, 0.1582], [0.0633, 0.7100, 0.0782],
  [0.1655, 0.8620, 0.0422], [0.2904, 0.9540, 0.0203], [0.4334, 0.9950, 0.0087],
  [0.5945, 0.9950, 0.0039], [0.7621, 0.9520, 0.0021], [0.9163, 0.8700, 0.0017],
  [1.0263, 0.7570, 0.0011], [1.0622, 0.6310, 0.0008], [1.0026, 0.5030, 0.0003],
  [0.8544, 0.3810, 0.0002], [0.6424, 0.2650, 0.0000], [0.4479, 0.1750, 0.0000],
  [0.2835, 0.1070, 0.0000], [0.1649, 0.0610, 0.0000], [0.0874, 0.0320, 0.0000],
  [0.0468, 0.0170, 0.0000], [0.0227, 0.0082, 0.0000], [0.0114, 0.0041, 0.0000],
  [0.0058, 0.0021, 0.0000], [0.0029, 0.0010, 0.0000], [0.0014, 0.0005, 0.0000],
  [0.0007, 0.0003, 0.0000], [0.0003, 0.0001, 0.0000], [0.0002, 0.0001, 0.0000],
  [0.0001, 0.0000, 0.0000], [0.0000, 0.0000, 0.0000],
];

// D65 daylight relative spectral power, 380-780 nm, 10 nm. PUBLISHED (CIE D65).
const D65 = [
  49.9755, 54.6482, 82.7549, 91.4860, 93.4318, 86.6823, 104.8650, 117.0080,
  117.8120, 114.8610, 115.9230, 108.8110, 109.3540, 107.8020, 104.7900, 107.6890,
  104.4050, 104.0460, 100.0000, 96.3342, 95.7880, 88.6856, 90.0062, 89.5991,
  87.6987, 83.2886, 83.6992, 80.0268, 80.2146, 82.2778, 78.2842, 69.7213,
  71.6091, 74.3490, 61.6040, 69.8856, 75.0870, 63.5927, 46.4182, 66.8054, 63.3828,
];

const HB_MOLAR_MASS = 64500; // g/mol, PUBLISHED

// white-point normaliser so a clear sample (transmittance 1) returns white
let YW = 0;
for (let i = 0; i < D65.length; i++) YW += D65[i] * CMF[i][1];

// Default optical depth through which we view the blood. 0.20 mm. ASSUMED,
// chosen so well-saturated blood reads as a strong scarlet and, as oxygen
// falls, slides toward a darker, bluer plum (the dusky lip a clinician reads):
// a thicker layer goes black, a thinner one washes pink. The physics -- which
// wavelengths survive the oxy/deoxy mix -- does the rest.
export const DEFAULT_MM = 0.20;

// bloodColour(sat, {hb, mm}) -> [r,g,b], 0..255.
//   sat : oxygen saturation, accepted as 0..1 or as a percentage 0..100.
//   hb  : haemoglobin, g/dL (default 15).
//   mm  : optical depth in millimetres (default 0.35).
export function bloodColour(sat, { hb = 15, mm = DEFAULT_MM } = {}) {
  let S = sat > 1.5 ? sat / 100 : sat;
  S = Math.min(1, Math.max(0, S));
  const cgl = hb * 10;             // g/dL -> g/L
  const Lcm = mm / 10;             // mm -> cm
  const k = 2.303 * cgl / HB_MOLAR_MASS * Lcm;
  let X = 0, Y = 0, Z = 0;
  for (let i = 0; i < EPS.length; i++) {
    const epsMix = S * EPS[i][0] + (1 - S) * EPS[i][1];
    const T = Math.exp(-epsMix * k);   // Beer-Lambert transmittance
    const r = D65[i] * T;
    X += r * CMF[i][0]; Y += r * CMF[i][1]; Z += r * CMF[i][2];
  }
  X /= YW; Y /= YW; Z /= YW;
  // XYZ (D65) -> linear sRGB
  let R = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  let G = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  let B = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
  const enc = (c) => {
    c = Math.min(1, Math.max(0, c));
    c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
    return Math.round(255 * c);
  };
  return [enc(R), enc(G), enc(B)];
}

// wavelength list, handy for callers that want to draw the spectrum
export function wavelengths() {
  return EPS.map((_, i) => LAM0 + i * DLAM);
}
