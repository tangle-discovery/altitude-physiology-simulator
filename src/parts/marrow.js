// Blood thickening: fast by losing water, then slowly by making red cells. Hb across the trip's nights.
import { fit } from './plot.js';
export function marrow(el, ctx) {
  el.innerHTML = `<div class="mawrap"><canvas class="mac" id="mac" role="img" aria-describedby="mad"></canvas></div><p id="mad" class="fine" aria-live="polite"></p>`;
  const c = el.querySelector('#mac'), wrap = el.querySelector('.mawrap'), desc = el.querySelector('#mad');
  const paint = () => {
    const s = ctx.store.get(), N = ctx.engine.simulateTrip(s.trip, s.who).nights;
    const w = wrap.clientWidth, h = Math.min(240, w * 0.5), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px';
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const ink = getComputedStyle(el).color, pad = { l: 40, r: 14, t: 14, b: 28 };
    const hb = N.map(n => n.awake.Hb), lo = 13, hi = Math.max(18, Math.ceil(Math.max(...hb)));
    const X = fit(0, Math.max(1, N.length - 1), pad.l, w - pad.r), Y = fit(lo, hi, h - pad.b, pad.t);
    g.strokeStyle = ink; g.globalAlpha = .4; g.lineWidth = 1; g.beginPath(); g.moveTo(pad.l, Y(14.8)); g.lineTo(w - pad.r, Y(14.8)); g.stroke();
    g.globalAlpha = .6; g.font = '12px Sign'; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillStyle = ink; g.fillText('sea-level normal', pad.l + 2, Y(14.8) - 2); g.globalAlpha = 1;
    g.strokeStyle = `rgb(${ctx.engine.bloodColour(85).join(',')})`; g.lineWidth = 2.4; g.beginPath();
    N.forEach((n, i) => { const y = Y(hb[i]); i ? g.lineTo(X(i), y) : g.moveTo(X(i), y); }); g.stroke();
    N.forEach((n, i) => { g.beginPath(); g.arc(X(i), Y(hb[i]), 2.6, 0, 7); g.fillStyle = `rgb(${ctx.engine.bloodColour(85).join(',')})`; g.fill(); });
    g.fillStyle = ink; g.globalAlpha = .6; g.textAlign = 'center'; g.textBaseline = 'top'; N.forEach((n, i) => g.fillText(i + 1, X(i), h - pad.b + 8));
    g.fillText('night', X((N.length - 1) / 2), h - pad.b + 18); g.globalAlpha = 1;
    desc.textContent = N.length < 2 ? 'Add nights to watch the blood thicken.' :
      `Haemoglobin rises from ${hb[0].toFixed(1)} to ${hb[N.length - 1].toFixed(1)} grams per decilitre over ${N.length} nights. In the first days this is mostly water leaving the plasma, not new cells; the real red-cell gain is slower and starts later.`;
  };
  new ResizeObserver(paint).observe(wrap); ctx.store.on(paint);
}
