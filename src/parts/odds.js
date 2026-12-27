// What changes the odds. Each line falls from "without" to "with", so a steeper fall is a bigger help.
// Every measure names what it was compared with. Numbers are people per 100, from trials, never a dose for you.
import { fit } from './plot.js';
const isLung = m => /-lungs$/.test(m.id) || /lungs dry/i.test(m.name);
export function odds(el, ctx) {
  const ms = Object.values(ctx.data.measures);
  const hasEff = m => m.effect && m.effect.per100_without != null && m.effect.per100_with != null;
  const drop = m => m.effect.per100_without - m.effect.per100_with;
  const ams = ms.filter(m => hasEff(m) && !isLung(m)).sort((a, b) => drop(b) - drop(a));
  const lung = ms.filter(m => hasEff(m) && isLung(m)).sort((a, b) => drop(b) - drop(a));
  const noEff = ms.filter(m => !hasEff(m));
  el.innerHTML = `<p class="odhead">For the common mountain sickness, the headache and sickness most people risk</p>
    <div class="odwrap"><canvas class="odc" id="odc" role="img" aria-label="Each measure as a line from how many of a hundred fall ill without it to how many with it."></canvas></div>
    <ul class="odlist" id="odlist"></ul>
    <p class="fine">A line that drops a long way helped a lot in trials; a flat line did little. The pale bar at the lower end is the range the trials left. Tap any for what it was compared with, who was left out, and the popular belief.</p>
    <p class="odhead">To keep water out of the lungs, the rare emergency, tested mostly on people who have had it before</p>
    <ul class="odlist" id="odlung"></ul>
    <p class="fine">A different danger, a different trial, a different kind of person. These numbers do not belong on the same line as the ones above, which is why they are apart.</p>
    ${noEff.length ? `<details class="odmore"><summary>${noEff.length} more where the trials found little, nothing, or nothing measured</summary><ul class="odlist odflat"></ul></details>` : ''}`;
  const c = el.querySelector('#odc'), wrap = el.querySelector('.odwrap'), list = el.querySelector('#odlist'), withEff = ams;
  const row = m => {
    const e = m.effect, drop = e ? e.per100_without - e.per100_with : null;
    return `<li><button type="button" class="odrow" aria-expanded="false"><span class="odn">${ctx.esc(m.name)}</span>${e ? `<span class="odnum">${Math.round(e.per100_without)}&rarr;${Math.round(e.per100_with)} in 100</span>` : `<span class="odnum odnone">little or none</span>`}</button><div class="odbody" hidden><p>${ctx.rich(m.short)}</p>${e ? `<p class="fine">Against ${ctx.esc(m.compared_with)}. ${e.n ? e.n.toLocaleString('en-US') + ' people, ' : ''}${e.trials ? e.trials + ' trials, ' : ''}${e.lo != null ? `${Math.round(e.lo)} to ${Math.round(e.hi)} in 100 with it. ` : ''}${ctx.esc(e.lasted || '')}${e.note ? ' ' + ctx.esc(e.note) : ''}</p>` : ''}${m.harms ? `<p class="fine"><b>Watch for:</b> ${ctx.esc([].concat(m.harms).join(' '))}</p>` : ''}${m.who_left_out ? `<p class="fine"><b>Left out of the trials:</b> ${ctx.esc([].concat(m.who_left_out).join(' '))}</p>` : ''}${m.belief ? `<p class="fine"><b>The belief:</b> ${ctx.rich(m.belief)}</p>` : ''}<p class="src">${ctx.cites(m.sources)}</p></div></li>`;
  };
  list.innerHTML = withEff.map(row).join('');
  el.querySelector('#odlung').innerHTML = lung.map(row).join('');
  const flat = el.querySelector('.odflat'); if (flat) flat.innerHTML = noEff.map(row).join('');
  el.querySelectorAll('.odrow').forEach(btn => btn.onclick = () => { const b = btn.nextElementSibling, open = !b.hidden; b.hidden = open; btn.setAttribute('aria-expanded', !open); });
  const paint = () => {
    const w = wrap.clientWidth, rows = withEff, dpr = Math.min(2, devicePixelRatio || 1);
    const pad = { t: 40, b: 34, l: 10, r: 12 }, h = Math.max(240, rows.length * 26 + pad.t + pad.b);
    c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px';
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const ink = getComputedStyle(el).color;
    const hi = Math.ceil((Math.max(...rows.map(m => m.effect.per100_without)) + 4) / 10) * 10;
    const X = fit(0, hi, pad.l + 6, w - pad.r - 6), y0 = pad.t, dy = (h - pad.t - pad.b) / rows.length, step = hi > 60 ? 20 : 10;
    g.font = '13px Sign, sans-serif';
    // the scale: how many of a hundred fall ill. Numbered, so a reader can read the fall off the chart, and knows the left is fewer.
    g.textAlign = 'center';
    for (let t = 0; t <= hi; t += step) {
      g.strokeStyle = ink; g.globalAlpha = .12; g.lineWidth = 1; g.beginPath(); g.moveTo(X(t), y0 - 8); g.lineTo(X(t), h - pad.b + 2); g.stroke();
      g.globalAlpha = .6; g.fillStyle = ink; g.textBaseline = 'top'; g.fillText(String(t), X(t), h - pad.b + 5);
    }
    g.globalAlpha = .75; g.textBaseline = 'bottom'; g.fillText('of 100 who fall ill \u2014 fewer, to the left, is better', (pad.l + w - pad.r) / 2, h - 1);
    // which dot is which, so the direction is never a guess
    g.textBaseline = 'middle'; g.textAlign = 'left'; const ly = 13;
    g.fillStyle = ink; g.globalAlpha = 1; g.beginPath(); g.arc(pad.l + 4, ly, 3.4, 0, 7); g.fill(); g.globalAlpha = .8; g.fillText('without', pad.l + 13, ly);
    const wx = pad.l + 13 + g.measureText('without').width + 18;
    g.fillStyle = '#d64500'; g.globalAlpha = 1; g.beginPath(); g.arc(wx, ly, 3.8, 0, 7); g.fill(); g.fillStyle = ink; g.globalAlpha = .8; g.fillText('with it', wx + 9, ly);
    g.globalAlpha = 1;
    rows.forEach((m, i) => {
      const y = y0 + i * dy + dy / 2, e = m.effect;
      if (e.lo != null) { g.globalAlpha = .22; g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.moveTo(X(e.lo), y); g.lineTo(X(e.hi), y); g.stroke(); g.globalAlpha = 1; }
      g.strokeStyle = ink; g.globalAlpha = .55; g.lineWidth = 1.4; g.beginPath(); g.moveTo(X(e.per100_without), y); g.lineTo(X(e.per100_with), y); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = ink; g.beginPath(); g.arc(X(e.per100_without), y, 3, 0, 7); g.fill();
      g.fillStyle = '#d64500'; g.beginPath(); g.arc(X(e.per100_with), y, 3.6, 0, 7); g.fill();
    });
  };
  new ResizeObserver(paint).observe(wrap); paint();
}
