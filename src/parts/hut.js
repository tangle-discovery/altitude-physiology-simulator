// "Nine in the hut tonight." The one picture: nine real, different bodies in one mountain dormitory,
// each breathing. The white breath is computed and drawn over the photograph; it comes in clusters and
// stops as you take them higher. What makes each of these nine different is in their card, and it is measured.
// Reads the baked picture and its map from ctx.art (hut.webp + hut.json), both as one pair. Hard-codes nothing.
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const SPAN = 90, DT = .1; // seconds of breath computed per sleeper

export function hut(el, ctx) {
  const E = ctx.engine, meta = ctx.art?.['hut.json'], src = ctx.art?.['hut.webp'];
  if (!meta || !src || !meta.sleepers) { el.innerHTML = '<p class="fine">The hut picture is not on file yet.</p>'; return; }
  const order = (meta.order || Object.keys(meta.sleepers)).filter(id => meta.sleepers[id]);
  const AR = meta.height / meta.width; // the picture's own shape

  // ---- the motion is the model's breathing for one healthy adult, the same body for each sleeper, only out of step ----
  // Showing nine different random bodies here would contradict what their own cards report (a child, for instance,
  // breathes MORE evenly than an adult). So the physiology is generic and labelled, and what truly sets these nine
  // apart lives in their measured cards. The one honest exception: Wayra was born high, so her baseline is acclimatised.
  const genWho = E.person();
  const wayraWho = E.person({ homeAlt: 3600 });
  const offOf = {}; order.forEach((id, i) => offOf[id] = (i * 11.3) % SPAN); // phase offsets, so the nine breathe out of step

  el.innerHTML = `
  <figure class="hut">
    <div class="hut-stage">
      <img class="hut-img" alt="" draggable="false">
      <canvas class="hut-breath" aria-hidden="true"></canvas>
      <div class="hut-hits"></div>
    </div>
    <figcaption>
      <p class="hut-say" aria-live="polite"></p>
      <div class="hut-ctrl">
        <label class="hut-h" for="hut-range">See them higher or lower</label>
        <input class="hut-range" id="hut-range" type="range" min="0" max="6000" step="50" aria-describedby="hut-alt">
        <output class="hut-alt" id="hut-alt" aria-live="polite"></output>
      </div>
      <div class="hut-card" role="region" aria-label="The person you touched" hidden></div>
      <p class="fine">Nine healthy bodies, drawn from the measured spread between people, on your own night. The white breath is the model's, one plume for each breath out, and it stops when the breath does. The conditions written in each card are measured in real studies, not acted out in the picture. ${ctx.esc(meta.credit || '')}</p>
    </figcaption>
  </figure>`;
  const $ = s => el.querySelector('.hut-' + s);
  const img = el.querySelector('img.hut-img'), stage = $('stage'), bc = $('breath'), hits = $('hits'), range = $('range');
  img.src = src;

  // ---- geometry: everything is a share of the picture, scaled to the shown width ----
  let W = 0, H = 0, dpr = 1;
  const px = p => [p[0] * W, p[1] * H];
  function size() {
    W = stage.clientWidth; if (!W) return; H = Math.round(W * AR); stage.style.height = H + 'px';
    dpr = Math.min(2, devicePixelRatio || 1); bc.width = Math.round(W * dpr); bc.height = Math.round(H * dpr);
    placeHits();
  }

  // ---- the trip, the chosen night, each sleeper's breath on it ----
  const highest = t => t.nights.reduce((b, n, i) => n.alt >= t.nights[b].alt ? i : b, 0);
  let S = ctx.store.get(), night = S.night > 0 ? clamp(S.night | 0, 0, S.trip.nights.length - 1) : highest(S.trip), alt = S.trip.nights[night].alt;
  const breaths = {}, comp = {}; let ver = 0;
  function nightOf(w) { return E.simulateTrip({ ...S.trip, nights: S.trip.nights.slice(0, night + 1) }, w).nights[night]; }
  function compute() {
    ver++; const gn = nightOf(genWho), wn = nightOf(wayraWho);
    comp.gen = { n: gn, b: E.breathe(gn, SPAN, { dt: DT, seed: 11 }) };
    comp.wayra = { n: wn, b: E.breathe(wn, SPAN, { dt: DT, seed: 13 }) };
    for (const id of order) breaths[id] = { src: id === 'wayra' ? comp.wayra : comp.gen, last: 1, puffs: [], t: offOf[id], wasFalling: false };
  }
  const srcOf = id => id === 'wayra' ? comp.wayra : comp.gen;
  const sample = (b, k, t) => { const f = clamp(t / DT, 0, b.n - 1.001), i = f | 0; return b[k][i] + (b[k][i + 1] - b[k][i]) * (f - i); };

  // ---- words ----
  const stops = id => Math.round(srcOf(id)?.n.stopsPerHour || 0);
  function say() {
    const gs = Math.round(comp.gen.n.stopsPerHour), ws = Math.round(comp.wayra.n.stopsPerHour);
    $('say').innerHTML = alt < 1 ? 'Near the sea. Nine people breathing evenly. <b>Take them higher.</b>'
      : gs < 1 ? `At ${ctx.height(alt)} a healthy body still breathes evenly. <b>Keep going up.</b>`
      : `At ${ctx.height(alt)}, watch the breath come in runs and fall quiet, about ${gs} times an hour in a healthy body${ws < gs - 3 ? `. ${ctx.esc(nameOf('wayra'))}, who was born up here, barely stirs` : ''}. <b>Touch a sleeper to meet them.</b>`;
    range.value = alt; range.setAttribute('aria-valuetext', ctx.height(alt)); $('alt').textContent = ctx.height(alt);
    img.alt = `A mountain hut dormitory seen from above, ${order.length} people asleep side by side at ${ctx.height(alt)}: different ages, sizes and skins, one with a breathing machine for sleep apnoea, a wheelchair at the foot of the beds. Each chest breathes, and some fall still between breaths.`;
  }
  const nameOf = id => (ctx.data.sleepers?.[id]?.name) || cap(id);
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

  // ---- the card: who you touched, and what is known ----
  let sel = null;
  function card(id) {
    sel = id; const d = ctx.data.sleepers?.[id], c = $('card'); if (!d) { c.hidden = true; return; }
    const n = srcOf(id)?.n, s = stops(id);
    c.hidden = false;
    // a close crop of this one sleeper, lifted from the baked picture by their own box, so the card shows the body the text names
    const bx = meta.sleepers[id]?.box; const face = bx ? `<div class="hut-face" aria-hidden="true" style="aspect-ratio:${(bx[2] * meta.width / (bx[3] * meta.height)).toFixed(3)};background-image:url('${src}');background-size:${(100 / bx[2]).toFixed(1)}% auto;background-position:${(bx[0] / (1 - bx[2]) * 100).toFixed(1)}% ${(bx[1] / (1 - bx[3]) * 100).toFixed(1)}%"></div>` : '';
    c.innerHTML = `<button type="button" class="hut-x" aria-label="Close">&times;</button>
      ${face}<h3 tabindex="-1">${ctx.esc(nameOf(id))}</h3>
      <p class="hut-line">${ctx.rich(d.line)}</p>
      ${n ? `<p class="hut-vitals">Tonight at ${ctx.height(alt)}: oxygen about <b>${Math.round(n.spo2Mean)}%</b> asleep${s >= 1 ? `, breath stops about <b>${s}</b> times an hour` : ', breathing steady'}. <span class="fine">Healthy-body model, not this person's condition.</span></p>` : ''}
      ${d.learn ? `<p class="hut-learn">${ctx.rich(d.learn)}</p>` : ''}
      <p class="src">${ctx.cites(d.sources || [])}</p>`;
    for (const b of hits.children) b.setAttribute('aria-pressed', b.dataset.id === id);
    c.querySelector('h3').focus({ preventScroll: true });
    c.querySelector('.hut-x').onclick = () => { c.hidden = true; sel = null; for (const b of hits.children) b.setAttribute('aria-pressed', 'false'); hits.querySelector(`[data-id="${id}"]`)?.focus({ preventScroll: true }); };
  }

  // ---- tap targets: one transparent button over each body, keyboard reachable ----
  function placeHits() {
    if (!W) return;
    hits.innerHTML = order.map(id => { const s = meta.sleepers[id], b = s.box || [s.chest[0] - .03, s.chest[1] - .1, .06, .25];
      return `<button type="button" class="hut-hit" data-id="${ctx.esc(id)}" aria-pressed="false" aria-label="${ctx.esc(nameOf(id))}, ${ctx.esc((ctx.data.sleepers?.[id]?.condition || '').replace(/-/g, ' ') || 'no condition on file')}. Read their story." style="left:${(b[0] * 100).toFixed(2)}%;top:${(b[1] * 100).toFixed(2)}%;width:${(b[2] * 100).toFixed(2)}%;height:${(b[3] * 100).toFixed(2)}%"></button>`;
    }).join('');
    for (const b of hits.children) b.onclick = () => card(b.dataset.id);
  }

  // ---- draw the breath over the picture ----
  function drawBreath(dt) {
    const g = bc.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    for (const id of order) {
      const rec = breaths[id]; if (!rec) continue; const b = rec.src.b;
      if (!ctx.still) rec.t = (rec.t + dt) % SPAN;
      const vol = sample(b, 'vol', rec.t), spo2 = sample(b, 'spo2', rec.t);
      // a breath out is the volume falling; spawn one soft puff at its start, so a pause shows as a gap
      const falling = vol < rec.last - .004; if (!ctx.still && falling && !rec.wasFalling && vol > .12) spawnPuff(rec, id);
      rec.wasFalling = falling; rec.last = vol;
      // puffs leave the mouth and drift the way the face points, then fade
      const s = meta.sleepers[id], [hx, hy] = px(s.mouth || s.head || s.chest);
      for (let i = rec.puffs.length; i--;) { const p = rec.puffs[i]; p.age += dt; if (p.age > p.life) { rec.puffs.splice(i, 1); continue; }
        const k = p.age / p.life, a = (1 - k) * p.s * .5, y = hy + p.dy * k, x = hx + p.dx * k, r = 3 + k * 10 * (W / 900);
        const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(226,236,246,${a})`); rg.addColorStop(1, 'rgba(226,236,246,0)'); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      if (ctx.still) { // one static plume so the picture reads without motion
        const f = s.faces || [0, -.4], [sx, sy] = px(s.mouth || s.head || s.chest), ox = f[0] * 22 * (W / 900), oy = f[1] * 22 * (W / 900), a = .22;
        const rg = g.createRadialGradient(sx + ox, sy + oy, 0, sx + ox, sy + oy, 12 * (W / 900)); rg.addColorStop(0, `rgba(226,236,246,${a})`); rg.addColorStop(1, 'rgba(226,236,246,0)'); g.fillStyle = rg; g.beginPath(); g.arc(sx + ox, sy + oy, 12 * (W / 900), 0, 7); g.fill();
      }
      // a faint chest lift on breathing in, clipped to the body, tinted by oxygen (never the only signal; stays subtle)
      if (vol > .05 && s.outline) { g.save(); clip(g, s.outline); const [cx, cy] = px(s.chest), rr = (s.chest_r || .025) * W * 1.6;
        const col = E.bloodColour(spo2), rg = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
        rg.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${clamp(vol, 0, 1) * .14})`); rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalCompositeOperation = 'soft-light'; g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill(); g.restore(); }
    }
    // the chosen sleeper is ringed in the "you can move this" colour, plus a thicker line, never colour alone
    if (sel && meta.sleepers[sel]?.outline) { g.save(); g.strokeStyle = getComputedStyle(el).getPropertyValue('--sign') || '#ffc800'; g.lineWidth = 2.5; g.globalAlpha = .9; trace(g, meta.sleepers[sel].outline); g.stroke(); g.restore(); }
  }
  // the breath leaves the mouth and travels the way the face points (hut.json `faces`, y down). Back-sleepers face near-up,
  // so their 2D plume is short; side-sleepers breathe clearly to one side. No more guessing the side from chest position.
  function spawnPuff(rec, id) { const s = meta.sleepers[id], f = s.faces || [0, -.4], d = (56 + Math.random() * 26) * (W / 900), j = (Math.random() - .5) * 7 * (W / 900);
    rec.puffs.push({ age: 0, life: 1.6 + Math.random() * .6, dx: f[0] * d + j, dy: f[1] * d - 6 * (W / 900), s: 1 }); }
  const trace = (g, poly) => { g.beginPath(); poly.forEach((p, i) => { const [x, y] = px(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
  const clip = (g, poly) => { trace(g, poly); g.clip(); };

  // ---- the clock ----
  let seen = false, running = false, last = 0;
  function frame(t) { if (!seen) { running = false; return; } requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (W) drawBreath(dt); }
  const wake = () => { if (!running && seen) { running = true; last = performance.now(); requestAnimationFrame(frame); } };

  // ---- the altitude control sets the chosen night, so the whole page stays one trip ----
  range.oninput = () => setAlt(+range.value);
  function setAlt(a) { a = clamp(Math.round(a / 50) * 50, 0, 6000); const t = S.trip, i = night;
    ctx.store.set({ trip: { ...t, nights: t.nights.map((n, j) => j === i ? { ...n, alt: a, name: Math.abs(n.alt - a) > 60 ? '' : n.name } : n) } }, { by: 'hut' }); }

  size(); compute(); say(); if (ctx.still) drawBreath(0);
  ctx.store.on((s, why) => {
    const was = alt; S = s;
    night = why.night || s.night > 0 ? clamp(s.night | 0, 0, s.trip.nights.length - 1) : highest(s.trip);
    alt = s.trip.nights[night].alt;
    if (why.trip || why.night || why.who) { compute(); if (sel) card(sel); }
    say();
    if (ctx.still && alt !== was) drawBreath(0); wake();
  });
  new ResizeObserver(() => { const w = W; if (stage.clientWidth !== w) { size(); if (ctx.still) drawBreath(0); } }).observe(stage);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) wake(); }, { rootMargin: '120px' }).observe(stage);
  img.addEventListener('load', () => { size(); if (ctx.still) drawBreath(0); });
}
