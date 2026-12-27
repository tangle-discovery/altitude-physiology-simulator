// The kidney taking the brake off, night by night. Over days: bicarbonate falls, breathing deepens, oxygen recovers.
import { fit, axis } from './plot.js';
const LINES = [
  ['oxygen in your blood', n => n.awake.SaO2, '%', 55, 100],
  ['bicarbonate (the brake)', n => n.awake.HCO3, '', 10, 28],
];
export function brake(el, ctx) {
  el.innerHTML = `<div class="brwrap"><canvas class="brc" id="brc" role="img" aria-describedby="brd"></canvas></div>
    <p id="brd" class="fine" aria-live="polite"></p>
    <p class="fine brkey"></p>`;
  const c = el.querySelector('#brc'), wrap = el.querySelector('.brwrap'), desc = el.querySelector('#brd');
  const paint = () => {
    const s = ctx.store.get(), sim = ctx.engine.simulateTrip(s.trip, s.who), N = sim.nights;
    const w = wrap.clientWidth, h = Math.min(300, w * 0.6), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px';
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const ink = getComputedStyle(el).color, pad = { l: 40, r: 40, t: 14, b: 30 };
    const X = fit(0, Math.max(1, N.length - 1), pad.l, w - pad.r);
    g.font = '12px Sign'; g.textAlign = 'center'; g.fillStyle = ink;
    N.forEach((n, i) => { g.globalAlpha = .55; g.fillText(i + 1, X(i), h - pad.b + 14); });
    g.globalAlpha = .8; g.textBaseline = 'top'; g.fillText('night', X((N.length - 1) / 2), h - pad.b + 24); g.globalAlpha = 1;
    LINES.forEach((L, li) => {
      const Y = fit(L[3], L[4], h - pad.b, pad.t), col = li === 0 ? `rgb(${ctx.engine.bloodColour(80).join(',')})` : ink;
      g.strokeStyle = col; g.globalAlpha = li ? .55 : 1; g.lineWidth = 2; g.setLineDash(li ? [5, 4] : []);
      g.beginPath(); N.forEach((n, i) => { const y = Y(L[1](n)); i ? g.lineTo(X(i), y) : g.moveTo(X(i), y); }); g.stroke(); g.setLineDash([]);
      N.forEach((n, i) => { g.fillStyle = col; g.beginPath(); g.arc(X(i), Y(L[1](n)), 2.6, 0, 7); g.fill(); });
      g.globalAlpha = 1;
    });
    const first = N[0], last = N[N.length - 1];
    desc.textContent = N.length < 2 ? 'Add more nights at one height to watch the kidney work over days.' :
      `Over ${N.length} nights, bicarbonate falls from ${Math.round(first.awake.HCO3)} to ${Math.round(last.awake.HCO3)} as the kidney lets the brake off, your breathing deepens, and the oxygen in your blood climbs back from ${Math.round(first.awake.SaO2)} to ${Math.round(last.awake.SaO2)} percent even though the mountain has not moved.`;
    el.querySelector('.brkey').innerHTML = `<span style="color:rgb(${ctx.engine.bloodColour(80).join(',')})">\u2014 oxygen</span> &nbsp; <span style="opacity:.6">- - bicarbonate, the brake</span>`;
  };
  new ResizeObserver(paint).observe(wrap); ctx.store.on(paint);
}
