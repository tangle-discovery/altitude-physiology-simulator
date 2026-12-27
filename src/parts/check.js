// "How far to trust this." Every dot is a real measurement the illness model never saw; the line is the model.
// Reads validation/illness-results.json (illnessResults) and, when the scientist lands it, validation/results.json (results).
import { fit, axis } from './plot.js';
export function check(el, ctx) {
  const R = ctx.data.illnessResults, S = ctx.data.results;
  if (!R) { el.innerHTML = '<p class="fine">The validation has not been built yet. Run <code>node validation/check-illness.mjs</code>.</p>'; return; }
  const n = R.rows.length, hit = R.rows.filter(r => r.hit).length;
  el.innerHTML = `
  <figure class="ck"><figcaption id="ck-illness">Who gets ill: ${hit} of ${n} held-out groups fall inside the model's range</figcaption>
    <div class="ckwrap"><canvas class="ckc" id="ck1" role="img" aria-describedby="ck1d"></canvas></div>
    <p id="ck1d" class="fine">Each mark is one group of people the model never saw while it was built (${R.people.toLocaleString('en-US')} people in ${R.sources} studies held out). Up the side, how many of a hundred the model expects to fall ill, with the bar showing its range. Along the bottom, how many actually did. A mark on the pale line means the model was right. It misses by ${R.mean_error_per_100} people in a hundred on average, against ${R.rivals.one_average_for_all.mean_error_per_100} for one flat average and ${R.rivals.height_alone.mean_error_per_100} for height alone.</p>
  </figure>
  <div class="two-say">
    <p><b>What it can do.</b> Told two groups from the same study, it puts the sicker one higher ${R.order_right_within_a_study.right} times out of ${R.order_right_within_a_study.pairs}. It gets the shape of a trip right.</p>
    <p><b>What it cannot do.</b> It is a statement about a crowd. The range on every number is wide on purpose. It will never tell one person whether they, tonight, are the one who falls ill. That was written down before any of this was run.</p>
  </div>
  <div id="ck-sat"></div>
  <div class="two-say ck-weak"${S ? '' : ' hidden'}>
    <p><b>Where the breathing model is weakest.</b> ${ctx.rich('Three misses worth knowing, and all on this page, not buried. It draws the oxygen asleep a few points too kind between 4,000 and 5,000 m: on the first nights at [[p:nussbaumer-2012|4,559 m]] it put the sleeping mean near 81% where it was measured at 67%. The waxing and waning cycle it draws is about 30 seconds; measured at [[p:salvaggio-1998|5,050 m]] it is nearer 20, and it should shorten as you climb, which the model does not do.')}</p>
    <p><b>Above 5,500 m it breaks.</b> ${ctx.rich('It cannot make a body breathe hard enough for the thinnest air: at the [[p:west-1983|summit of Everest]] it leaves carbon dioxide at 13 mmHg where the real climbers held 7.5. That is why everything past that height is drawn as a dashed line and called extrapolation. Lower down, where almost every traveller goes, the held-out oxygen and blood gases sit within a few points of the measurements.')}</p>
  </div>`;
  el.querySelector('#ck-sat').insertAdjacentHTML('beforebegin', '<div id="ck-oneperson"></div>');
  if (ctx.data.onePerson?.length) onePerson(el.querySelector('#ck-oneperson'), ctx);
  const c = el.querySelector('#ck1'), wrap = el.querySelector('.ckwrap');
  const paint = () => {
    const w = wrap.clientWidth, h = Math.min(w, 420), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px';
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const pad = { l: 46, r: 12, t: 10, b: 40 }, X = fit(0, 100, pad.l, w - pad.r), Y = fit(0, 100, h - pad.b, pad.t);
    const ink = getComputedStyle(el).color;
    axis(g, { x: X, y: Y, pad, w, h, ink, xlabel: 'measured, per 100', ylabel: 'model, per 100', ticks: [0, 25, 50, 75, 100] });
    g.strokeStyle = ink; g.globalAlpha = .35; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(100), Y(100)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    for (const r of R.rows) {
      g.strokeStyle = ink; g.globalAlpha = .28; g.lineWidth = 1; g.beginPath(); g.moveTo(X(r.seen), Y(r.lo)); g.lineTo(X(r.seen), Y(r.hi)); g.stroke();
      g.globalAlpha = 1; g.beginPath(); g.arc(X(r.seen), Y(r.predicted), 3.4, 0, 7);
      g.fillStyle = r.hit ? ink : '#d64500'; g.fill();
    }
    g.globalAlpha = 1;
  };
  new ResizeObserver(paint).observe(wrap); paint();
  if (S?.bands) satPanel(el.querySelector('#ck-sat'), ctx, S);
}
const BREAK = 5500; // metres: beyond here the model is extrapolation, not checked against data
function satPanel(el, ctx, S) {
  // results.json, read loosely: bands [{alt,lo,mid,hi}], points [{alt,sat,sd?,n?,source,held_out,model?,day?,note?}], gases [...], error, held_out_note
  const bands = (S.bands || []).slice().sort((a, b) => a.alt - b.alt);
  const pts = (S.points || []).filter(p => p && isFinite(p.alt) && isFinite(p.sat));
  const held = pts.filter(p => p.held_out);
  const withModel = pts.filter(p => isFinite(p.model));
  const near = withModel.filter(p => Math.abs(p.sat - p.model) <= 3).length;
  const maxAlt = Math.max(6000, ...bands.map(b => b.alt), ...pts.map(p => p.alt));
  const ALT = Math.ceil(maxAlt / 500) * 500, loSat = 50, hiSat = 100;
  const err = S.error || null;
  el.innerHTML = `<figure class="ck"><figcaption id="ck2cap">Oxygen in the blood by height: the model against measurements it was never shown</figcaption>
    <div class="ckwrap"><canvas class="ckc" id="ck2" role="img" aria-describedby="ck2d ck2cap"></canvas></div>
    <p id="ck2d" class="fine">The pale band is the model's arrival-day oxygen across healthy people, so you can see how fast it falls. The marks are measured and every one was held out while the model was built. They are lifelong residents at rest, fully acclimatised, so they sit above the arrival band; each short line joins a measurement to what the model says for an acclimatised body at that height.${err ? ` Across them the model is off by ${err.held_out_mean ?? err.mean} points of saturation on average (${near} of ${withModel.length} within 3).` : ''} Right of ${ctx.height(BREAK)} the band is dashed: that is extrapolation, not checked against data. ${ctx.esc(S.held_out_note || '')}</p>
    <details class="ck-table"><summary>The measurements, with sources</summary><div class="ck-scroll"><table><thead><tr><th>Height</th><th>Day</th><th>Measured</th><th>Model</th><th>People</th><th>Held out</th><th>Source</th></tr></thead><tbody>${pts.slice().sort((a, b) => a.alt - b.alt).map(p => `<tr><td>${ctx.height(p.alt)}</td><td>${p.day ?? ''}</td><td>${p.sat}%${p.sd != null ? ' &plusmn;' + p.sd : ''}</td><td>${isFinite(p.model) ? Math.round(p.model) + '%' : ''}</td><td>${p.n ?? ''}</td><td>${p.held_out ? 'yes' : 'no'}</td><td>${ctx.cites([p.source])}</td></tr>`).join('')}</tbody></table></div></details>
  </figure>${S.gases?.length ? gasFigure() : ''}`;
  const c = el.querySelector('#ck2'), wrap = c.closest('.ckwrap');
  const paint = () => {
    const w = wrap.clientWidth, h = Math.min(w, 420), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px';
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const pad = { l: 46, r: 12, t: 10, b: 40 }, x = fit(0, ALT, pad.l, w - pad.r), y = fit(loSat, hiSat, h - pad.b, pad.t);
    const ink = getComputedStyle(el).color;
    frame(g, { w, h, pad, x, y, ink, ALT, feet: ctx.store.get().feet, yTick: [50, 60, 70, 80, 90, 100], yfmt: v => v + '%', ylabel: 'oxygen in blood' });
    if (bands.length > 1) {
      const seg = bands.filter(b => b.alt <= BREAK); drawBand(g, seg.length > 1 ? seg : bands, x, y, ink, false);
      const far = bands.filter(b => b.alt >= BREAK); if (far.length > 1) drawBand(g, far, x, y, ink, true);
    }
    for (const p of pts) {
      const px = x(p.alt); g.globalAlpha = .5; g.strokeStyle = ink; g.lineWidth = 1;
      if (p.sd != null) { g.beginPath(); g.moveTo(px, y(p.sat - p.sd)); g.lineTo(px, y(p.sat + p.sd)); g.stroke(); }
      if (isFinite(p.model)) { g.globalAlpha = .7; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(px, y(p.sat)); g.lineTo(px, y(p.model)); g.stroke(); g.setLineDash([]);
        g.globalAlpha = .9; g.beginPath(); g.moveTo(px - 3, y(p.model)); g.lineTo(px + 3, y(p.model)); g.stroke(); }
      g.globalAlpha = 1; mark(g, px, y(p.sat), p.held_out, ink, 'o');
    }
    g.globalAlpha = 1;
  };
  new ResizeObserver(paint).observe(wrap); paint();
  if (S.gases?.length) gasPaint(el, ctx, S.gases, ALT);
}
// a compact blood-gas panel: measured vs model, by height
function gasFigure() {
  return `<figure class="ck"><figcaption id="ck3cap">Blood gases by height: oxygen and carbon dioxide in the arteries, model against measurement</figcaption>
    <div class="ckwrap"><canvas class="ckc" id="ck3" role="img" aria-describedby="ck3d ck3cap"></canvas></div>
    <p id="ck3d" class="fine">Circles are the pressure of oxygen in arterial blood, squares the pressure of carbon dioxide, both in mmHg. Filled marks were used in building, hollow marks were held out. Each short line runs to the model's value. The summit points, past 5,500 m, are where the model breaks: it cannot drive breathing hard enough, so it leaves too much carbon dioxide behind.</p>
    <p class="ck-leg"><span class="ck-k ck-o"></span> oxygen (PaO<sub>2</sub>) &nbsp; <span class="ck-k ck-s"></span> carbon dioxide (PaCO<sub>2</sub>)</p></figure>`;
}
function gasPaint(host, ctx, gases, ALT) {
  const c = host.querySelector('#ck3'); if (!c) return; const wrap = c.closest('.ckwrap');
  const gs = gases.filter(p => isFinite(p.alt) && isFinite(p.value));
  const hiY = Math.ceil(Math.max(45, ...gs.map(p => Math.max(p.value, p.model || 0))) / 10) * 10;
  const paint = () => {
    const w = wrap.clientWidth, h = Math.min(w, 420), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px';
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const pad = { l: 46, r: 12, t: 10, b: 40 }, x = fit(0, ALT, pad.l, w - pad.r), y = fit(0, hiY, h - pad.b, pad.t);
    const ink = getComputedStyle(host).color, yt = []; for (let v = 0; v <= hiY; v += 20) yt.push(v);
    frame(g, { w, h, pad, x, y, ink, ALT, feet: ctx.store.get().feet, yTick: yt, yfmt: v => v, ylabel: 'mmHg' });
    for (const p of gs) { const px = x(p.alt), co2 = /co2/i.test(p.variable || '');
      g.globalAlpha = .5; g.strokeStyle = ink; g.lineWidth = 1;
      if (p.sd != null) { g.beginPath(); g.moveTo(px, y(p.value - p.sd)); g.lineTo(px, y(p.value + p.sd)); g.stroke(); }
      if (isFinite(p.model)) { g.globalAlpha = .7; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(px, y(p.value)); g.lineTo(px, y(p.model)); g.stroke(); g.setLineDash([]);
        g.globalAlpha = .9; g.beginPath(); g.moveTo(px - 3, y(p.model)); g.lineTo(px + 3, y(p.model)); g.stroke(); }
      g.globalAlpha = 1; mark(g, px, y(p.value), p.held_out, ink, co2 ? 's' : 'o');
    }
  };
  new ResizeObserver(paint).observe(wrap); paint();
}
// shared frame: axes, grid, extrapolation shade
function frame(g, { w, h, pad, x, y, ink, ALT, feet, yTick, yfmt, ylabel }) {
  g.strokeStyle = ink; g.globalAlpha = .5; g.lineWidth = 1; g.beginPath(); g.moveTo(pad.l, pad.t); g.lineTo(pad.l, h - pad.b); g.lineTo(w - pad.r, h - pad.b); g.stroke();
  g.font = '13px Sign, sans-serif'; g.fillStyle = ink;
  for (const v of yTick) { g.globalAlpha = .12; g.beginPath(); g.moveTo(pad.l, y(v)); g.lineTo(w - pad.r, y(v)); g.stroke(); g.globalAlpha = .7; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(yfmt(v), pad.l - 6, y(v)); }
  for (let a = 0; a <= ALT; a += 1000) { g.globalAlpha = .7; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(feet ? Math.round(a * 3.28084) : a, x(a), h - pad.b + 6); }
  g.globalAlpha = .9; g.textBaseline = 'bottom'; g.textAlign = 'center'; g.fillText(feet ? 'height, feet' : 'height, metres', (pad.l + w - pad.r) / 2, h - 2);
  g.save(); g.translate(11, (pad.t + h - pad.b) / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'top'; g.fillText(ylabel, 0, 0); g.restore();
  if (ALT > BREAK) { g.globalAlpha = .06; g.fillStyle = ink; g.fillRect(x(BREAK), pad.t, x(ALT) - x(BREAK), h - pad.b - pad.t); }
  g.globalAlpha = 1;
}
function mark(g, px, py, hollow, ink, shape) {
  g.lineWidth = 1.8; g.strokeStyle = ink; g.fillStyle = hollow ? '#fff' : ink;
  if (shape === 's') { g.beginPath(); g.rect(px - 3.2, py - 3.2, 6.4, 6.4); hollow ? (g.fill(), g.stroke()) : g.fill(); }
  else { g.beginPath(); g.arc(px, py, 3.6, 0, 7); hollow ? (g.fill(), g.stroke()) : g.fill(); }
}
function band(bands, alt) { let b = null; for (const x of bands) if (x.alt <= alt + 1e-6) b = x; else break; return b; }
function drawBand(g, bands, x, y, ink, dashed) {
  if (bands.length < 2) return;
  g.save(); g.fillStyle = ink; g.globalAlpha = dashed ? .08 : .16; g.beginPath();
  bands.forEach((b, i) => { const X = x(b.alt), Y = y(b.hi); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
  for (let i = bands.length - 1; i >= 0; i--) g.lineTo(x(bands[i].alt), y(bands[i].lo));
  g.closePath(); g.fill();
  g.globalAlpha = dashed ? .5 : .9; g.strokeStyle = ink; g.lineWidth = 1.4; if (dashed) g.setLineDash([5, 4]);
  g.beginPath(); bands.forEach((b, i) => { const X = x(b.alt), Y = y(b.mid ?? (b.lo + b.hi) / 2); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
  g.setLineDash([]); g.restore();
}

// Can any test say it will be YOU? 100 people, 35 will be ill; a chosen test sorts them, and shows how often it is wrong.
function onePerson(el, ctx) {
  const tests = ctx.data.onePerson.slice().sort((a, b) => (b.caught + b.cleared) - (a.caught + a.cleared));
  const pick = tests.find(t => /past/.test(t.id)) || tests[0];
  el.innerHTML = `<figure class="ck op"><figcaption>Can a test say it will be you? 100 people on a trip where 35 fall ill</figcaption>
    <label class="oplab">Try a test: <select class="opsel"></select></label>
    <div class="opgrid" id="opgrid" role="img"></div>
    <p class="opkey"><span class="opd ill flag"></span> ill, the test warned them &nbsp; <span class="opd ill"></span> ill, the test missed &nbsp; <span class="opd flag"></span> well, falsely alarmed &nbsp; <span class="opd"></span> well, cleared</p>
    <p id="opsay" class="fine" aria-live="polite"></p></figure>`;
  const sel = el.querySelector('.opsel'), grid = el.querySelector('#opgrid'), say = el.querySelector('#opsay');
  sel.innerHTML = tests.map((t, i) => `<option value="${i}">${ctx.esc(t.test)}${t.checked ? '' : ' (not checked on new people)'}</option>`).join('');
  sel.value = tests.indexOf(pick);
  const draw = () => {
    const t = tests[+sel.value], ILL = 35, well = 65;
    const caughtN = Math.round(ILL * t.caught / 100), missedN = ILL - caughtN;
    const clearedN = Math.round(well * t.cleared / 100), falseN = well - clearedN;
    // order: caught (ill+flag), missed (ill), false (flag), cleared
    const cells = [].concat(Array(caughtN).fill('ill flag'), Array(missedN).fill('ill'), Array(falseN).fill('flag'), Array(clearedN).fill(''));
    grid.innerHTML = cells.map(c => `<span class="opd ${c}"></span>`).join('');
    grid.setAttribute('aria-label', `${caughtN + falseN} of 100 people are told they will be ill. ${caughtN} of them truly will; ${falseN} are warned for nothing; and ${missedN} who fall ill are told they are fine.`);
    const flagged = caughtN + falseN;
    say.innerHTML = `This test tells <b>${flagged}</b> of 100 people they will be ill. Only <b>${caughtN}</b> of those truly will, <b>${falseN}</b> are frightened for nothing, and <b>${missedN}</b> who do fall ill are told they are fine. ${t.checked ? 'Checked on people it was not built on.' : '<b>Never checked on new people</b>, so it is probably worse than this.'} ${ctx.cites([t.source])}`;
  };
  sel.onchange = draw; draw();
}
