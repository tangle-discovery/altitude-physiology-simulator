// The oxygen cascade: the fall in oxygen pressure from the open sky down to the blood, at your bed and at the sea.
// Computed from ctx.engine for the visitor's current night. Every step is a real pressure, in mmHg.
import { fit } from './plot.js';
const STEPS = [
  ['in the open air', h => 0.2093 * h.PB, 'One fifth of the air is oxygen, at the sea and on Everest alike. Only the pressure is less.'],
  ['in your windpipe', h => 0.2093 * (h.PB - 47), 'Warmed and wetted, the air picks up water vapour, which pushes oxygen aside. This costs the same 47 mmHg everywhere, so it bites hardest when there is least to spare.'],
  ['in the air sacs', h => h.PAO2, 'Here oxygen crosses into blood and carbon dioxide comes back. Breathing harder lifts this step; it is the one your body can move.'],
  ['in the arteries', h => h.PaO2, 'A small drop as blood mixes and the lung falls short of perfect. Higher up, blood moves too fast to fully load, and this gap grows.'],
];
export function stairs(el, ctx) {
  el.innerHTML = `<div class="stwrap"><canvas class="stc" id="stc" role="img" aria-describedby="std"></canvas></div><p id="std" class="fine"></p><div class="stlead" aria-live="polite"></div>`;
  const c = el.querySelector('#stc'), wrap = el.querySelector('.stwrap'), lead = el.querySelector('.stlead'), desc = el.querySelector('#std');
  let hover = -1;
  const paint = () => {
    const s = ctx.store.get(), bed = s.trip.nights[Math.min(s.night, s.trip.nights.length - 1)] || s.trip.nights[0];
    const here = ctx.engine.simulateTrip({ home: s.trip.home, nights: [bed], hoursUp: 6 }, s.who).hours[0];
    const sea = ctx.engine.simulateTrip({ home: 0, nights: [{ alt: 0 }], hoursUp: 6 }, s.who).hours[0];
    const w = wrap.clientWidth, h = Math.min(360, w * 0.62), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px';
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const ink = getComputedStyle(el).color, pad = { l: 8, r: 8, t: 26, b: 34 };
    const Y = fit(0, 160, h - pad.b, pad.t), n = STEPS.length, bw = (w - pad.l - pad.r) / n;
    g.font = '13px Sign, sans-serif'; g.textAlign = 'center';
    const bars = STEPS.map(st => [st[1](sea), st[1](here)]);
    for (let i = 0; i < n; i++) {
      const x = pad.l + i * bw, [vs, vh] = bars[i], cx = x + bw / 2;
      // sea-level ghost
      g.globalAlpha = .22; g.fillStyle = ink; g.fillRect(x + bw * .2, Y(vs), bw * .6, (h - pad.b) - Y(vs));
      g.globalAlpha = 1;
      // this bed, coloured like blood for the last two (where it is in the body), stone for the air steps
      const col = i >= 2 ? `rgb(${ctx.engine.bloodColour(here.SaO2).join(',')})` : '#7d8a9c';
      g.fillStyle = col; g.fillRect(x + bw * .22, Y(vh), bw * .56, (h - pad.b) - Y(vh));
      if (i === hover) { g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(x + bw * .22, Y(vh), bw * .56, (h - pad.b) - Y(vh)); }
      g.fillStyle = ink; g.globalAlpha = .9; g.textBaseline = 'bottom'; g.fillText(Math.round(vh), cx, Y(vh) - 3);
      g.globalAlpha = .7; g.textBaseline = 'top';
      wrapText(g, STEPS[i][0], cx, h - pad.b + 5, bw - 4);
      g.globalAlpha = 1;
    }
    // the connecting fall line at this bed
    g.strokeStyle = ink; g.globalAlpha = .5; g.lineWidth = 1.5; g.beginPath();
    bars.forEach((b, i) => { const x = pad.l + i * bw + bw / 2; i ? g.lineTo(x, Y(b[1])) : g.moveTo(x, Y(b[1])); }); g.stroke(); g.globalAlpha = 1;
    desc.textContent = `From about ${Math.round(bars[0][1])} mmHg of oxygen pressure in the open air at ${ctx.height(bed.alt)}, down to ${Math.round(here.PaO2)} in the arteries, where your blood leaves ${Math.round(here.SaO2)} percent full. At the sea the arteries would sit near ${Math.round(sea.PaO2)}. The pale bars are the sea for comparison.`;
    lead.innerHTML = hover >= 0 ? `<b>${STEPS[hover][0]}</b> ${STEPS[hover][2]}` : '<span class="fine">Tap a step to see why oxygen drops there.</span>';
  };
  const pick = e => { const r = c.getBoundingClientRect(), x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; hover = Math.min(STEPS.length - 1, Math.max(0, Math.floor((x - 8) / ((r.width - 16) / STEPS.length)))); paint(); };
  c.addEventListener('pointerdown', pick); c.style.touchAction = 'pan-y';
  new ResizeObserver(paint).observe(wrap); ctx.store.on(paint);
}
function wrapText(g, t, x, y, max) { const words = t.split(' '); let line = '', yy = y; for (const w of words) { if (g.measureText(line + w).width > max && line) { g.fillText(line.trim(), x, yy); line = ''; yy += 15; } line += w + ' '; } g.fillText(line.trim(), x, yy); }
