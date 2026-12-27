// Your blood's colour, night by night, computed from how oxygen- and oxygen-poor haemoglobin swallow light.
// Not a mood ring: the same drop of blood, the same light, only the oxygen changes.
const LAYER = { mm: 3 }; // blood stays red (honest physics); a thicker layer makes the fall in oxygen read as real darkening
export function blood(el, ctx) {
  el.innerHTML = `<div class="blwrap"><canvas class="blc" id="blc" role="img" aria-describedby="bld"></canvas></div>
    <p id="bld" class="fine" aria-live="polite"></p>
    <div class="blscale"><canvas id="bls" aria-hidden="true"></canvas><div class="bllab"><span>100% full, bright</span><span>50%, dark</span></div></div>
    <p class="fine blnote">${ctx.rich('Lower is the rule up here, not an alarm by itself. In a survey of 6,289 people [[p:rojas-camayo-2018|the middle reading was 96% at 2,500 m, and 87% by 4,500 m]], and [[p:nussbaumer-2012|well people asleep near 4,500 m spend much of the night in the 60s and 70s]] and wake fine. The trend over days, and how you feel, say more than any one reading.')}</p>`;
  const c = el.querySelector('#blc'), wrap = el.querySelector('.blwrap'), desc = el.querySelector('#bld'), sc = el.querySelector('#bls');
  const paint = () => {
    const s = ctx.store.get(), sim = ctx.engine.simulateTrip(s.trip, s.who), nights = sim.nights;
    const home = ctx.engine.simulateTrip({ home: s.trip.home, nights: [{ alt: s.trip.home }] }, s.who).nights[0];
    const all = [{ alt: s.trip.home, name: 'home', spo2Mean: home.spo2Mean, awake: home.awake }, ...nights];
    const w = wrap.clientWidth, h = Math.min(190, w * 0.42), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px';
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const ink = getComputedStyle(el).color, n = all.length, gap = 4, bw = (w - gap * (n - 1)) / n;
    const sel = Math.min(s.night + 1, n - 1);
    all.forEach((nt, i) => {
      const sat = nt.awake ? nt.awake.SaO2 : nt.spo2Mean, x = i * (bw + gap);
      g.fillStyle = `rgb(${ctx.engine.bloodColour(sat, LAYER).join(",")})`;
      g.fillRect(x, 0, bw, h - 26);
      if (i === sel) { g.strokeStyle = ink; g.lineWidth = 2.5; g.strokeRect(x + 1, 1, bw - 2, h - 28); }
      g.fillStyle = ink; g.globalAlpha = i === sel ? 1 : .65; g.font = (i === sel ? '600 ' : '') + '13px Sign'; g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillText(Math.round(sat) + '%', x + bw / 2, h - 22);
      g.globalAlpha = i === sel ? .85 : .5; g.font = '12px Sign'; g.fillText(i ? ctx.height(nt.alt).replace(/,\d{3}/, m => m) : 'home', x + bw / 2, h - 9);
      g.globalAlpha = 1;
    });
    const nt = all[sel], sat = nt.awake ? nt.awake.SaO2 : nt.spo2Mean;
    desc.textContent = `${sel ? 'At ' + ctx.height(nt.alt) : 'At home'}, awake, your blood leaves the lungs about ${Math.round(sat)} percent full of oxygen. At sea level it would sit in the high 90s.`;
    // continuous scale
    const sw = sc.clientWidth || w, sh = 22; sc.width = sw * dpr; sc.height = sh * dpr; sc.style.width = '100%'; sc.style.height = sh + 'px';
    const gg = sc.getContext('2d'); gg.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let x = 0; x < sw; x++) { const v = 100 - (x / sw) * 50; gg.fillStyle = `rgb(${ctx.engine.bloodColour(v, LAYER).join(",")})`; gg.fillRect(x, 0, 1, sh); }
  };
  c.addEventListener('pointerdown', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, s = ctx.store.get(), n = s.trip.nights.length + 1; const i = Math.floor(x * n); if (i > 0) ctx.store.set({ night: Math.min(s.trip.nights.length - 1, i - 1) }); });
  new ResizeObserver(paint).observe(wrap); ctx.store.on(paint);
}
