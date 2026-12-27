// The hero: a sleeper along the skyline, and the row of beds you drag up and down the mountain.
// Every blanket is woven from that night's computed breaths; blood colour is oxygen; yellow is what you can move.
// Reads and writes the trip only through ctx.store. While a finger is down, changes carry why.drag = true, so heavy parts may wait for why.settled.
import { picker } from './places.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x, TAU = 7;
const PAUSE = 5; // seconds without air before we call it a stop; also written on the sky
const hash = n => { let t = n * 0x6D2B79F5 + 0x3C6EF372 | 0; t = Math.imul(t ^ t >>> 15, 2246822519); t = Math.imul(t ^ t >>> 13, 3266489917); return ((t ^ t >>> 16) >>> 0) / 4294967296; };

/* ---------- the body, in hundredths of its length, lying on its back. Drawn by hand from standard proportions. ---------- */
// [x, y, how much a breath lifts this point]
const TOP = [[.3,-3.6,0],[.9,-6.4,0],[2.6,-8.7,0],[4.6,-9.9,0],[5.7,-10.2,0],[6.4,-11.3,0],[7.5,-12.6,0],[7.9,-11.6,0],[8.5,-11.2,0],[9.1,-11.6,0],[9.6,-11.1,0],[10.2,-11.4,0],[10.9,-10.8,0],[12,-11.1,0],[12.9,-10.3,0],[13.6,-8.4,0],[15.3,-7.5,0],[17,-7.7,.1],[18.8,-9,.3],[21.5,-11,.7],[25,-12.7,1],[29,-13.3,1.1],[33,-12.8,1.15],[37,-12.2,1.3],[42,-12.1,1.1],[47,-11.6,.5],[51,-11.3,.1],[55,-11,0],[62,-9.9,0],[69,-8.5,0],[73,-8.4,0],[77,-7.3,0],[83,-6.7,0],[88,-5.4,0],[92,-5.8,0],[95.4,-8,0],[98.8,-11.6,0],[101.2,-13.7,0],[102.9,-13,0],[102.6,-11,0],[101,-7.6,0],[100,-3.4,0]];
const BOT = [[100,-3.4],[99.4,-.6],[97.3,-.45],[94,-1.6],[88,-1],[81,-.45],[75,-1.2],[69,-1.4],[61,-.45],[54,-.45],[49,-.45],[43,-1.8],[37,-1.5],[29,-.45],[22,-.45],[17.5,-1.2],[14,-2.7],[11,-2.2],[7.5,-1.1],[3.8,-1],[1.3,-2],[.3,-3.6]];
function spline(p, first, c) { if (first) c.moveTo(p[0][0], p[0][1]); for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], d = p[i + 1], e = p[i + 2] || d, k = 1 / 6; c.bezierCurveTo(b[0] + (d[0] - a[0]) * k, b[1] + (d[1] - a[1]) * k, d[0] - (e[0] - b[0]) * k, d[1] - (e[1] - b[1]) * k, d[0], d[1]); } }

// S = pixels per hundredth of body length; b = breath, 1 is an ordinary one at home; the chest moves four times as far as a real one
function sleeper(c, blood, S, ox, oy, b, sat) {
  c.save(); c.translate(ox, oy); c.scale(S, S); b = clamp(b, 0, 3); const up = b * .62, dn = b * .95;
  const top = TOP.map(p => [p[0], p[1] - up * p[2]]), col = blood(sat); let g;
  c.beginPath(); spline(top, true, c); spline(BOT, false, c); c.closePath();
  g = c.createLinearGradient(0, -14, 0, 0); g.addColorStop(0, '#5d6d82'); g.addColorStop(.35, '#33425a'); g.addColorStop(1, '#141c2b'); c.fillStyle = g; c.fill(); c.save(); c.clip();
  c.fillStyle = 'rgba(214,224,232,.34)'; for (let i = 0; i < 25; i++) { const x = 14 + i * 1.5, y = x < 20 ? -3.9 + (x - 14) * .28 : x < 34 ? -2.3 : -2.3 - 1.3 * Math.sin((x - 34) / 17 * 3.14); c.save(); c.translate(x, y); c.rotate(-.1); c.fillRect(-.5, -.85, 1.08, 1.7); c.fillRect(-.1, .85, .4, .9); c.restore(); }
  c.strokeStyle = 'rgba(214,224,232,.2)'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(53, -5.2); c.quadraticCurveTo(62, -6, 72, -4.8); c.stroke(); c.lineWidth = 1.2; c.beginPath(); c.moveTo(74.5, -4.6); c.lineTo(92, -2.9); c.stroke(); c.beginPath(); c.ellipse(51, -4.6, 3.1, 2.2, -.5, 0, TAU); c.stroke();
  // skull and brain
  c.lineWidth = .5; c.strokeStyle = 'rgba(225,233,240,.5)'; c.beginPath(); c.ellipse(5.1, -5.6, 4.2, 3.95, .1, 0, TAU); c.stroke(); c.fillStyle = blood(sat, .42); c.beginPath(); c.ellipse(4.9, -5.7, 3.55, 3.3, .1, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(10,16,28,.55)'; c.lineWidth = .22; for (let i = 0; i < 11; i++) { const a = i * .571, q = 1.5 + .5 * (i % 3); c.beginPath(); for (let k = 0; k <= 12; k++) { const f = k / 12, r = 3.4 - f * q, w = a + .2 * Math.sin(f * 9 + i * 2) * (1 - f * .4) + f * .35, X = 4.9 + Math.cos(w) * r, Y = -5.7 + Math.sin(w) * r * .92; k ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke(); }
  // lung, opened by the midriff moving down and the ribs lifting
  const lung = () => { c.beginPath(); c.moveTo(18.2, -6.2); c.bezierCurveTo(19.5, -9.2 - up * .4, 23.5, -11.3 - up, 28.6 + dn * .5, -11.7 - up * 1.05); c.bezierCurveTo(29.6 + dn * .9, -10.8 - up, 28.2 + dn * 1.35, -8.6, 30.2 + dn * 1.4, -6.2); c.bezierCurveTo(31.6 + dn * 1.3, -4.4, 34 + dn, -3.2, 35.2 + dn * .6, -1.7); c.bezierCurveTo(30, -1, 22.5, -1.1, 19.4, -2.6); c.bezierCurveTo(17.6, -3.6, 17.5, -5, 18.2, -6.2); c.closePath(); };
  lung(); g = c.createRadialGradient(25, -6.5, .5, 26, -6, 11); g.addColorStop(0, blood(sat, .98)); g.addColorStop(1, blood(sat, .5)); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(238,242,244,.55)'; c.lineWidth = .22; c.stroke();
  c.save(); lung(); c.clip(); c.strokeStyle = 'rgba(238,242,244,.36)';
  const tree = (x, y, a, l, w, n) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); if (n) { tree(X, Y, a - .42, l * .76, w * .68, n - 1); tree(X, Y, a + .5, l * .72, w * .66, n - 1); } };
  tree(24.4, -6.2, .35, 2.6 + dn * .25, .5, 5); tree(24.2, -6.2, -1.15, 1.9 + up * .2, .42, 4); tree(24, -6, 2.2, 1.5, .4, 4); c.restore();
  // heart
  c.fillStyle = 'rgba(10,16,28,.5)'; c.beginPath(); c.ellipse(28.1 + dn * .5, -8.9 - up * .6, 3.5, 2.35, .42, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.ellipse(28.1 + dn * .5, -8.9 - up * .6, 3.15, 2.02, .42, 0, TAU); c.fill();
  // liver and gut stay stone: they say nothing about oxygen here
  c.fillStyle = 'rgba(139,150,165,.2)'; c.beginPath(); c.moveTo(31 + dn * 1.1, -10.4 - up); c.bezierCurveTo(36, -11.6 - up, 40, -10.8, 41, -9); c.bezierCurveTo(39, -6, 36, -4, 34.5 + dn * .8, -4); c.bezierCurveTo(32 + dn, -6, 31 + dn, -8, 31 + dn * 1.1, -10.4 - up); c.fill();
  c.strokeStyle = 'rgba(139,150,165,.22)'; c.lineWidth = 1.05; c.beginPath(); for (let i = 0; i < 5; i++) { const x = 42 + i * 1.75; c.moveTo(x, -9.6 - up * .5); c.quadraticCurveTo(x + .9, -7, x, -5); } c.stroke();
  // the great vessels
  c.strokeStyle = col; c.lineWidth = .95; c.beginPath(); c.moveTo(26.6 + dn * .3, -8.6 - up * .4); c.bezierCurveTo(23.6, -9.4, 22.2, -6, 24.6, -4.6); c.bezierCurveTo(30, -3.6, 38, -4.9, 46, -5); c.stroke();
  c.lineWidth = .62; c.beginPath(); c.moveTo(24, -7.7); c.bezierCurveTo(20, -7, 17, -5.8, 13.4, -6); c.bezierCurveTo(11, -6, 9.3, -5.4, 8.2, -5); c.moveTo(46, -5); c.bezierCurveTo(50, -5, 52, -7.2, 57, -7); c.bezierCurveTo(66, -6.6, 70, -4, 76, -3.7); c.lineTo(93, -2.7); c.stroke();
  // windpipe from nose and mouth, then the ribs
  c.strokeStyle = 'rgba(238,242,244,.8)'; c.lineWidth = .62; c.beginPath(); c.moveTo(7.9, -10.8); c.bezierCurveTo(9, -8.4, 10.4, -7.4, 13, -7); c.bezierCurveTo(17, -6.7, 20, -6.6, 24.2, -6.3); c.stroke(); c.lineWidth = .4; c.beginPath(); c.moveTo(9.4, -11); c.quadraticCurveTo(9.7, -8.8, 11, -7.7); c.stroke();
  c.lineWidth = .42; c.strokeStyle = 'rgba(238,242,244,.3)'; for (let i = 0; i < 10; i++) { const x = 19.4 + i * 1.55, k = Math.sin((i + 1.2) / 11 * 2.6); c.beginPath(); c.moveTo(x, -2.2); c.bezierCurveTo(x - .6 + i * .12, -5, x + 1.4 + i * .2, -8 * k - 1.5, x + 3.6 + i * .12 - dn * .25, -9.9 * k - 1.6 - up * 1.02); c.stroke(); }
  c.restore(); c.lineJoin = 'round'; c.beginPath(); spline(top, true, c); c.strokeStyle = 'rgba(238,242,244,.95)'; c.lineWidth = 1.7 / S; c.stroke(); c.restore();
}

/* ---------- pauses ---------- */
function pausesOf(b) { const out = []; let s = -1; for (let i = 0; i <= b.n; i++) { const q = i < b.n && Math.abs(b.flow[i]) < .05; if (q && s < 0) s = i; if (!q && s >= 0) { if ((i - s) * b.dt >= PAUSE) out.push([s * b.dt, i * b.dt, s > 0 && i < b.n]); s = -1; } } return out; }
const typical = p => { const d = p.filter(x => x[2]).map(x => x[1] - x[0]).sort((a, b) => a - b); return d.length ? d[d.length >> 1] : 0; };

/* ---------- weaving: one thread per row, painted from vol (thickness) and spo2 (colour) ---------- */
const HUMP = [0,0,0,0,0,.1,.42,.66,.86,.97,1,.97,.92,.9,.86,.8,.74,.68,.62,.58,.56,.5,.42,.36,.33,.38,.62,.8,.5,.12,0]; // cloth over somebody on their back
const hump = u => { const f = clamp(u, 0, 1) * (HUMP.length - 1), i = Math.min(HUMP.length - 2, f | 0); return HUMP[i] + (HUMP[i + 1] - HUMP[i]) * (f - i); };
function weaveInto(cv, engine, LUT, REF, n, w, h, seed, { pitch = 5.5, lie = 0, fringe = 12, draft = 1 } = {}) {
  const dpr = Math.min(2, devicePixelRatio || 1), W = Math.max(8, Math.round(w * dpr)), H = Math.max(8, Math.round(h * dpr)), P = pitch * dpr, L = lie * dpr, hang = Math.max(P * 2, H - fringe * dpr);
  const secs = Math.round(w * (dpr > 1 ? 1.15 : .95)), slack = String(engine.VERSION || '').startsWith('stub') ? 30 : 0; // the stub starts every sample at the same point of its cycle
  const rows = clamp(Math.ceil(h / pitch / 8) * 8, 8, 80), t0 = performance.now(), wv = engine.weave(n, { rows: Math.ceil(rows / draft), secondsPerRow: secs + slack, seed });
  if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H; cv.style.height = h + 'px';
  const cost = performance.now() - t0, c = cv.getContext('2d'), im = c.createImageData(W, H), d = new Uint32Array(im.data.buffer), dt = wv.dt || .25, k = Math.max(1, Math.round(2.1 / dt)), top = new Float32Array(W);
  for (let x = 0; x < W; x++) top[x] = L * (1 - hump(x / W));
  // warp: the threads a breath is woven round. Bare where nobody breathes, loose at the foot.
  const wp = Math.round(4.2 * dpr); for (let x = wp >> 1, q = 0; x < W; x += wp, q++) { const end = H - Math.round(hash(q + seed * 7) * fringe * dpr * .7); for (let y = Math.ceil(top[x]); y < end; y++) { const f = y > hang ? Math.round(Math.sin((y - hang) / (5 * dpr) + q) * (y - hang) / (6 * dpr)) : 0, X = clamp(x + f, 0, W - 2); d[y * W + X] = 0xff7a6552; if (dpr > 1) d[y * W + X + 1] = 0xff947f6b; } }
  let env = new Float32Array(0);
  for (let r = 0; r < rows; r++) { // a draft shows each sampled thread more than once, shifted, until the finger lifts
    const { vol, spo2 } = wv.rows[r % wv.rows.length], lap = Math.floor(r / wv.rows.length) / draft, all = vol.length, N = Math.min(all, Math.round(secs / dt)), off = slack ? Math.floor(hash(r + seed * 31) * slack / dt) : 0, yr = (r + .55) * P; if (yr > hang) break;
    if (env.length !== all) env = new Float32Array(all);
    for (let i = off; i < Math.min(all, off + N + 1); i++) { let m = 0; for (let j = Math.max(0, i - k), e = Math.min(all - 1, i + k); j <= e; j += 2) if (vol[j] > m) m = vol[j]; env[i] = m; }
    const x0 = Math.round(hash(r * 2 + seed) * 2.4 * dpr), x1 = W - Math.round(hash(r * 2 + 1 + seed) * 2.4 * dpr), sink = yr < 2.2 * L ? 1 - yr / (2.2 * L) : 0;
    for (let x = x0; x < x1; x++) {
      const f = (x / W + lap) % 1 * (N - 1), i = off + (f | 0), v = vol[i] + ((vol[i + 1] ?? vol[i]) - vol[i]) * (f % 1), a = env[i] / REF;
      let t = P * .5 * (a * .52 + v / REF * .5); if (a < .12 || t < .4) continue; if (t > P * 1.25) t = P * 1.25;
      const yc = yr + top[x] * sink, q = clamp(Math.round(spo2[i] * 4), 0, 400) * 3, R = LUT[q], G = LUT[q + 1], B = LUT[q + 2], over = ((x / wp | 0) + r) & 1 ? 1 : .82, y0 = Math.max(0, Math.ceil(yc - t)), y1 = Math.min(H - 1, Math.floor(yc + t));
      for (let y = y0; y <= y1; y++) { const u = (y - yc) / t; let s = (1.18 - .5 * (u + .35) * (u + .35)) * over; if (y1 - y < 1) s *= .42; d[y * W + x] = 0xff000000 | Math.min(255, B * s) << 16 | Math.min(255, G * s) << 8 | Math.min(255, R * s); }
    }
  }
  c.putImageData(im, 0, 0); return cost;
}

/* ---------- far mountains, finished once ---------- */
function ridge(r, n, base, amp) { let p = [r(), r()]; while (p.length < n) { const q = []; for (let i = 0; i < p.length - 1; i++) q.push(p[i], (p[i] + p[i + 1]) / 2 + (r() - .5) * 2.1 / (p.length - 1) ** .85); q.push(p[p.length - 1]); p = q; } return p.map(v => base - amp * clamp(v, -.3, 1.5)); }
function mountains(c, W, H, ground) {
  let k = 0; const r = () => hash(++k * 13 + 5), g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#070c17'); g.addColorStop(.7, '#152238'); g.addColorStop(1, '#26364f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 900; i++) { const m = r() ** 5, s = .5 + 1.1 * m; c.fillStyle = `rgba(238,242,244,${.18 + .7 * m})`; c.fillRect(r() * W, r() * H * .8, s, s); }
  [[H * .93, H * .4, '#1d2b42', 501], [H * .99, H * .3, '#141f31', 1900]].forEach(([y, a, f, sd], q) => { let z = sd; const R = () => hash(++z), p = ridge(R, 220, y, a), dx = W / (p.length - 1); c.beginPath(); c.moveTo(0, H); p.forEach((v, i) => c.lineTo(i * dx, v)); c.lineTo(W, H); c.fillStyle = f; c.fill();
    // rock in hachures, as on survey maps: moon side in snow, far side dark
    for (let i = 1; i < p.length; i++) { const up = p[i] < p[i - 1]; for (let j = 0; j < 2; j++) { const x = (i - 1 + R()) * dx, y0 = p[i] + R() * 3, l = (6 + R() * 26) * (q ? .7 : 1); c.strokeStyle = up ? `rgba(222,232,240,${.1 + .2 * R()})` : `rgba(5,9,17,${.2 + .25 * R()})`; c.lineWidth = .7 + R() * .8; c.beginPath(); c.moveTo(x, y0); c.lineTo(x + (up ? -l * .35 : l * .35), y0 + l); c.stroke(); } } });
  c.fillStyle = '#0a101c'; c.fillRect(0, ground - .5, W, H); const h = c.createLinearGradient(0, ground, 0, H); h.addColorStop(0, '#f3f7f9'); h.addColorStop(1, '#dbe4ea'); c.fillStyle = h; c.fillRect(0, ground, W, H - ground);
}

const HEAD = '<svg class="ns-head" viewBox="0 0 22 20" aria-hidden="true"><path fill="#f6f9fb" d="M0 20C-1 14 2 12.500 9 13L22 15V20Z"/><path fill="#1b2636" d="M2.500 9.500C2.500 4.500 5.500 2.500 9 2.300L10.500.300 12.200 2.500 13.600 1.900 14.200 3 15.700 3.300 16.600 5.200 18.500 8 22 9V15.500L12 16.500C6 17 2.500 14.500 2.500 9.500Z"/></svg>';

export function nightSky(el, ctx) {
  const { engine, store } = ctx, dpr = () => Math.min(2, devicePixelRatio || 1);
  // one table for blood, filled by the engine. Seen through a 3 mm layer, as in the hut of a hundred: blood stays red the whole
  // way (it has to; that is the honest physics), but a thicker layer makes the fall in oxygen read as a real darkening, so a
  // higher, hungrier bed is a visibly darker bed. The near-constancy of the hue is the point, said in words in the blood hour.
  const LAYER = { mm: 3 };
  const LUT = new Uint8Array(402 * 3); for (let i = 0; i <= 401; i++) { const c = engine.bloodColour(Math.min(100, i / 4), LAYER); LUT[i * 3] = c[0]; LUT[i * 3 + 1] = c[1]; LUT[i * 3 + 2] = c[2]; }
  const blood = (s, a = 1) => { const k = clamp(Math.round(s * 4), 0, 400) * 3; return `rgba(${LUT[k]},${LUT[k + 1]},${LUT[k + 2]},${a})`; };

  const first = ['colorado-ski-week', 'everest-base-camp', 'kilimanjaro-machame', 'cusco-inca-trail', 'la-paz-fly-in', 'lhasa-by-train', 'alps-hut-weekend', 'mont-blanc'], all = Object.values(ctx.data.trips || {}), presets = [...first.map(id => all.find(t => t.id === id)).filter(Boolean), ...all.filter(t => !first.includes(t.id))];
  const live = document.createElement('div'); live.className = 'ns-in';
  live.innerHTML = `
  <div class="ns-sky"><canvas class="ns-scene" role="img" aria-label="A person asleep on their back along a mountain skyline, seen from the side with lungs, heart and blood vessels showing. Their breath is written across the night sky, and the line goes flat while they do not breathe."></canvas>
    <p class="ns-who"></p><p class="ns-acts"><button type="button" class="ns-snd" aria-label="Listen to this sleeper">Listen</button></p></div>
  <div class="ns-snow">
  <p class="ns-say" aria-live="polite" aria-atomic="true"><span class="ns-st"></span> Of a hundred people going up this way, <b class="ns-rg"></b> get mountain sickness. <span class="ns-gs"></span> <b class="ns-ill">${ctx.rich('[[n:illness-model|0]]')}</b><span class="ns-from"></span>.</p>
  <p class="ns-lever">${ctx.rich('[[p:cdc-yellow-book-altitude|This ragged breathing is ordinary up high]], not the danger in itself. What moves the real risk is [[p:schneider-2002|how fast you go up]], [[p:rossetti-2017|not how fit you are]].')} Drag a bed lower, or add a night on the way, to watch it change. Every tested way to shift it is in <a href="#plan">what changes the odds</a>.</p>
  <div class="ns-trips" role="group" aria-label="Start from a trip"><button type="button" class="ns-own" aria-expanded="false" aria-controls="ns-plan">My own trip</button>${presets.map(t => `<button type="button" class="ns-pre" data-id="${ctx.esc(t.id)}">${ctx.esc(t.name)}</button>`).join('')}</div>
  <div class="ns-plan" id="ns-plan" hidden><div class="ns-f"><label for="ns-home">I live in</label><div class="ns-fh"></div></div><div class="ns-f ns-f2"><label for="ns-to">I am going to</label><div class="ns-ft"></div></div>
    <div class="ns-stay" role="group" aria-label="How many nights"><span>and stay</span><button type="button" class="ns-less" aria-label="One night fewer">−</button><output class="ns-n"></output><button type="button" class="ns-more" aria-label="One night more">+</button></div></div>
  <div class="ns-loom" role="group" aria-label="Your trip. One bed for each night. Move a bed up or down to change the height you sleep at."><canvas class="ns-ground" aria-hidden="true"></canvas>
    <div class="ns-level" aria-hidden="true"><span></span></div><p class="ns-tip"></p><div class="ns-slip" role="status"></div><div class="ns-cols"><div class="ns-run"></div></div></div>
  <div class="ns-where"><label class="ns-q"></label><div class="ns-pick"></div><p class="ns-do"><button type="button" class="ns-next">One more night here</button><button type="button" class="ns-cut">Take this night out</button></p>
    <p class="ns-note" role="status"></p></div>
  <div class="ns-key"><canvas class="ns-scale" role="img" aria-label="Blood colour from 100 percent oxygen, bright red, to 50 percent, dark"></canvas><p>Each thread is a stretch of that night, one bead for each breath. Where the thread is missing, nobody is breathing.</p></div>
  </div>
  <div class="ns-pair"><h2>Two healthy people in the same bed</h2><p class="ns-ps"></p><div class="ns-two">${[0, 1].map(() => '<figure><canvas class="ns-mini" aria-hidden="true"></canvas><canvas class="ns-cloth" aria-hidden="true"></canvas><figcaption><strong></strong><span></span><button type="button">Send this sleeper up the mountain</button></figcaption></figure>').join('')}</div>
    <p class="fine">Computed for invented people, not measured on you. We draw the chest moving four times as far as a real one does, and count a stop when no air moves for ${PAUSE} seconds. The beep falls in pitch as oxygen falls; its steady pulse and the size of its steps are assumed.</p></div>`;
  const $ = q => live.querySelector('.ns-' + q);
  const put = (n, t) => { if (n.__t !== t) { n.__t = t; n.innerHTML = t; } }, short = a => ctx.height(a).replace(/[^\d-]/g, '');

  let mineAt = 0; const forget = () => { before = null; slip(-2); mineAt = performance.now(); };
  let S = store.get(), sim, HN, ill, sel = 0, drag = null, keyT = 0, before = null, REF = .5, open = -2; // open = the bed whose slip is showing
  const trip = () => store.get().trip, N = () => trip().nights.length;
  const altOf = i => i < 0 ? trip().home : trip().nights[i].alt, nameOf = i => i < 0 ? trip().homeName || '' : trip().nights[i].name || '';
  const night = i => i < 0 ? HN : sim.nights[Math.min(i, sim.nights.length - 1)];
  const compute = () => { sim = engine.simulateTrip(S.trip, S.who); HN = engine.simulateTrip({ ...S.trip, nights: [{ alt: S.trip.home, name: 'Home' }] }, S.who).nights[0]; };
  const count = () => { ill = { ...engine.illness(S.trip) }; for (const k of ['perHundred', 'lo', 'hi']) ill[k] = Math.round(ill[k]); };
  function calibrate() { const b = engine.breathe(HN, 60, { dt: .25, seed: 3 }), p = []; for (let i = 20; i < b.n - 20; i += 16) { let m = 0; for (let j = i - 9; j < i + 9; j++) m = Math.max(m, b.vol[j] || 0); p.push(m); } p.sort((a, c) => a - c); REF = Math.max(.15, p[p.length >> 1]); }

  /* ----- changing the trip ----- */
  // a bed keeps its place name until somebody moves it; after that it has only a height. It can fall back into its own place, never into another's.
  const roots = () => cols.forEach((o, j) => { if (j && trip().nights[j - 1]?.name) o.root = { ...trip().nights[j - 1] }; });
  const write = (t, how) => store.set({ trip: t }, how);
  function setAlt(i, a, how) {
    const t = trip(); a = clamp(Math.round(a / 10) * 10, Math.min(0, t.home), MAX);
    if (i < 0) { if (a !== t.home) write({ ...t, home: a, homeName: '' }, how); return a; }
    let to = { alt: a, name: '' }; const own = cols[i + 1].root; if (own && Math.abs(own.alt - a) <= (how?.drag ? Math.max(30, 2.2 / perM()) : 5)) to = { ...own };
    const old = t.nights[i]; if (to.alt === old.alt && to.name === (old.name || '')) return to.alt;
    if (how?.drag && navigator.vibrate && ((to.name && !old.name) || Math.floor(to.alt / 500) !== Math.floor(old.alt / 500))) try { navigator.vibrate(to.name ? 12 : 5); } catch { /* not allowed here */ }
    write({ ...t, nights: t.nights.map((n, j) => j === i ? to : n) }, how); return to.alt;
  }
  let growing = -1, dropping = -1;
  function add(i) { // one more night after night i; after home it is one bed on the way up
    const t = trip(); if (N() >= 30) return; tip(2); remember(i + 1, 0);
    const n = i < 0 ? { name: '', alt: Math.round((t.home + t.nights[0].alt) / 20) * 10 } : { name: t.nights[i].name, alt: t.nights[i].alt };
    growing = i + 1; sel = i + 1; store.set({ trip: { ...t, nights: [...t.nights.slice(0, i + 1), n, ...t.nights.slice(i + 1)] }, night: i + 1 });
  }
  function cut(i) { if (i < 0 || N() < 2) return; const t = trip(); remember(i, 1); dropping = i; sel = Math.min(i, N() - 2); store.set({ trip: { ...t, nights: t.nights.filter((_, j) => j !== i) }, night: sel }); requestAnimationFrame(() => requestAnimationFrame(() => cols[sel + 1]?.bed.focus({ preventScroll: true }))); }
  // the trip as it stood when the last act began, so every change can say what it changed
  function remember(at = -1, gone = 0) { const o = cols.map((c, j) => night(j - 1).spo2Mean); if (at >= 0) gone ? o.splice(at + 1, 1) : o.splice(at + 1, 0, o[at]); before = { ill: ill.perHundred, o }; mineAt = performance.now(); cols.forEach(c => c.was.classList.remove('on')); }

  /* ----- the beds ----- */
  const loom = $('loom'), run = $('run'), scroller = $('cols'), level = $('level'); let LW = 0, LH = 0, GX = 34, padT = 50, padB = 104, cw = 50, LIE = 18, UP = 34, wide = 66, MAX = 6000, slid = 0, big = false, cols = [], dirty = new Set(), lastAlts = [];
  const X = j => j * cw + (j > sel + 1 ? wide - cw : 0), wOf = j => j === sel + 1 ? wide : cw; // left edge and width of column j; column 0 is home
  const upOf = o => cols[sel + 1] === o ? UP + (big ? 14 : 16) : UP, lieOf = o => cols[sel + 1] === o ? LIE + 8 : LIE;
  const Y = a => padT + (MAX - a) / MAX * (LH - padT - padB), perM = () => (LH - padT - padB) / MAX;
  function makeCol(seed) {
    const c = document.createElement('div'); c.className = 'ns-col';
    c.innerHTML = `<div class="ns-was"><span></span></div><div class="ns-bed" role="slider" tabindex="0" aria-orientation="vertical" aria-valuemin="0">${HEAD}<canvas aria-hidden="true"></canvas><div class="ns-sign"><span></span></div><div class="ns-hem"></div></div><div class="ns-no"></div><button type="button" class="ns-plus">+</button>`;
    const q = s => c.querySelector('.ns-' + s), bed = q('bed'), o = { c, bed, sign: bed.querySelector('.ns-sign span'), hem: q('hem'), cv: bed.querySelector('canvas'), was: q('was'), no: q('no'), plus: q('plus'), seed }, ix = () => cols.indexOf(o) - 1;
    bed.addEventListener('pointerdown', e => { if (e.button) return; try { bed.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } const i = ix(); const was = open; select(i); c.classList.add('held'); drag = { i, id: e.pointerId, y: e.clientY, a: altOf(i), moved: false, was }; });
    bed.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return; const dy = e.clientY - drag.y; if (!drag.moved) { if (Math.abs(dy) < 4) return; drag.moved = true; slip(-2); tip(1); drag.y += Math.sign(dy) * 3; mark(); }
      const a = clamp(drag.a - (e.clientY - drag.y) / perM(), Math.min(0, trip().home), MAX), at = setAlt(drag.i, a, { drag: true }); drag.at = nameOf(drag.i) ? at : a; placeBed(o, drag.at); showLevel(true); // the bed follows the finger now; its cloth follows within the frame
    });
    const end = e => { if (!drag || drag.id !== e.pointerId) return; const m = drag.moved, w = drag.was; drag = null; if (!m && e.type === 'pointerup') slip(w === ix() ? -2 : ix()); c.classList.remove('held'); if (m) { placeBed(o, altOf(ix())); showLevel(false); tip(); unmark(); store.set({ trip: trip() }, { settled: true }); } need.sky = 2; cols.forEach((o, j) => { if (o.draft) dirty.add(j - 1); }); };
    bed.addEventListener('pointerup', end); bed.addEventListener('pointercancel', end);
    bed.addEventListener('focus', () => { if (!drag && ix() !== sel) select(ix()); });
    bed.addEventListener('keydown', e => {
      const i = ix(), s = { ArrowUp: 50, ArrowRight: 50, ArrowDown: -50, ArrowLeft: -50, PageUp: 500, PageDown: -500 }[e.key]; let a = altOf(i);
      if (s) a += s; else if (e.key === 'Home') a = 0; else if (e.key === 'End') a = MAX; else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const w = open; select(i); return slip(w === i ? -2 : i); } else if (e.key === 'Escape') return slip(-2); else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return cut(i); } else return;
      e.preventDefault(); if (!keyT) mark(); slip(-2); tip(1); clearTimeout(keyT); keyT = setTimeout(() => { keyT = 0; unmark(); showLevel(false); store.set({ trip: trip() }, { settled: true }); }, 900); setAlt(i, a); showLevel(true);
    });
    o.plus.onclick = () => add(ix()); return o;
  }
  const placeBed = (o, a) => { o.y = Y(a); o.bed.style.transform = `translateY(${(o.y - upOf(o)).toFixed(1)}px)`; if (o.wy !== undefined) o.was.classList.toggle('near', Math.abs(o.wy - o.y) < 72); };
  function mark() { remember(); const o = cols[sel + 1]; o.wy = Y(altOf(sel)); o.was.style.transform = `translateY(${o.wy}px)`; o.was.firstChild.textContent = Math.round(before.o[sel + 1]) + '%'; o.was.classList.add('on', 'near'); }
  function unmark() { const o = cols[sel + 1]; if (o?.was.classList.contains('near')) o.was.classList.remove('on'); }
  function showLevel(on) { level.classList.toggle('on', on); if (!on) return; const o = cols[sel + 1]; level.style.transform = `translateY(${(o.y ?? Y(altOf(sel))).toFixed(1)}px)`; level.style.width = Math.max(GX, GX + X(sel + 1) - slid) + 'px'; level.firstChild.textContent = short(altOf(sel)); }
  // the slip pinned beside a tapped bed: that night in four lines
  function slip(i) { open = i; tip(); const el = $('slip'); el.classList.toggle('on', i > -2); if (i < -1) return put(el, ''); const n = night(i), nm = nameOf(i), stops = n.stopsPerHour >= 1;
    put(el, `<b>${i < 0 ? 'Home' : 'Night ' + (i + 1)}${nm ? ', ' + ctx.esc(nm) : ''}</b><span>Oxygen ${Math.round(n.awake.SaO2)}% awake, ${Math.round(n.spo2Mean)}% asleep${stops ? `, down to ${Math.round(n.spo2Low)}%` : ''}</span><span>${stops ? `Breathing stops ${Math.round(n.stopsPerHour)} times an hour${air.typ ? `, about ${Math.round(air.typ)} seconds each` : ''}` : 'Breathing hardly ever stops'}</span>${stops && n.cycle > 0 ? `<span>It swells and fades every ${Math.round(n.cycle)} seconds</span>` : ''}`);
    const w = big ? 290 : 206, h = el.offsetHeight, x = GX + X(i + 1) + wOf(i + 1) / 2 - slid, y = Y(altOf(i)), dy = big ? 68 : 58, left = clamp(x - w / 2, 6, LW - w - 6), under = y + dy + h < LH - 4; el.style.width = w + 'px'; el.classList.toggle('up', !under); el.style.setProperty('--x', clamp(x - left, 12, w - 12) + 'px'); el.style.transform = `translate(${left.toFixed(0)}px,${(under ? y + dy : Math.max(4, y - UP - h - 22)).toFixed(0)}px)`; }
  function select(i, tell = true) {
    const was = sel; sel = clamp(i, -1, N() - 1); if (open > -2 && open !== sel) slip(-2); need.sky = 2; need.words = true; pairStale = true; ask(); if (was !== sel || !cols[sel + 1]?.c.classList.contains('sel')) arrange(true); if (tell && sel >= 0 && store.get().night !== sel) store.set({ night: sel });
    const x = X(sel + 1); if (loom.classList.contains('slide') && (x < slid || x + wide > slid + LW - GX)) scroller.scrollTo({ left: x - (LW - GX) / 2, behavior: ctx.still ? 'auto' : 'smooth' });
  }
  // where every column stands; the chosen one is wider, its sign bigger, with arrows on it
  function arrange(ease) {
    cols.forEach((o, j) => { const c = o.c, w = wOf(j), on = j === sel + 1; c.classList.toggle('ease', ease && !ctx.still); c.classList.toggle('sel', on); c.style.left = X(j) + 'px'; c.style.width = w + 'px'; c.style.setProperty('--up', upOf(o) + 'px'); c.style.setProperty('--lie', lieOf(o) + 'px'); if (o.w !== w || o.on !== on) { o.w = w; o.on = on; dirty.add(j - 1); } if (!(drag && drag.moved && drag.i === j - 1)) placeBed(o, altOf(j - 1)); });
    tip();
  }
  // told once, pinned to the bed itself: first drag it, then stay longer. Each goes away for good when it has been done.
  let step = 0; const TIPS = ['Drag this bed up or down', 'Tap + to stay one more night'];
  function tip(next) {
    if (next !== undefined && next > step) step = next; const el = $('tip'), o = cols[sel + 1]; loom.classList.toggle('known', step > 0); el.classList.toggle('on', step < 2 && !drag && open < -1); if (step > 1 || !o || !LW) return; put(el, TIPS[step]); if (step === 0) o.bed.append(hand);
    const w = el.offsetWidth, h = el.offsetHeight, mid = GX + X(sel + 1) + wide / 2 - slid, x = step ? mid + wide / 2 : mid, over = o.y - upOf(o) - h - 12, y = step ? LH - 36 - h - 10 : over > -4 ? Math.max(3, over) : o.y + (big ? 74 : 62), left = clamp(x - w / 2, 6, LW - w - 6); el.classList.toggle('up', !step && over <= -4); el.style.setProperty('--x', clamp(x - left, 14, w - 14) + 'px'); el.style.transform = `translate(${left.toFixed(0)}px,${y.toFixed(0)}px)`;
  }
  const hand = document.createElement('i'); hand.className = 'ns-hand'; hand.innerHTML = '<svg viewBox="-1 -1 25 29" aria-hidden="true"><path fill="#fff" stroke="#0a101c" stroke-width="1.6" stroke-linejoin="round" d="M8.500 2.500a2.100 2.100 0 0 1 4.200 0V11.500l6.500 1.400c1.700.4 2.700 1.800 2.500 3.500l-.8 6a4.200 4.200 0 0 1-4.200 3.600h-4.900a5 5 0 0 1-4-2L1.900 17c-.8-1-.6-2.400.4-3.100 1-.7 2.300-.5 3.100.4l3.100 3.200z"/></svg>';
  function shape(first) { // as many columns as the trip has nights
    const n = N() + 1; 
    if (growing >= 0 && n === cols.length + 1) { const from = cols[growing], o = makeCol(100 + growing * 97 + n * 13); o.c.style.left = X(growing) + wOf(growing) + 'px'; o.c.style.width = '0px'; from.c.after(o.c); cols.splice(growing + 1, 0, o); void o.c.offsetWidth; }
    else if (dropping >= 0 && n === cols.length - 1) cols.splice(dropping + 1, 1)[0].c.remove();
    else { while (cols.length > n) cols.pop().c.remove(); while (cols.length < n) { const o = makeCol(108 + cols.length * 97); cols.push(o); run.append(o.c); } }
    growing = dropping = -1; layout(first);
  }
  function layout(first) {
    const r = loom.getBoundingClientRect(); if (!r.width) return; LW = r.width; LH = r.height; big = LW > 799; GX = big ? 66 : S.feet ? 42 : 38; padT = big ? 84 : 70; padB = big ? 100 : 80; LIE = big ? 30 : 17; UP = big ? 50 : 34;
    // frame the axis to this trip, not a fixed 0-6000: an empty top third pushed the beds low and small. Floor stays at 0 so home and sea level still read.
    const high = Math.max(S.trip.home, ...S.trip.nights.map(n => n.alt)); if (!drag) MAX = clamp(Math.ceil((high + 500) / 500) * 500, 1500, 9000);
    const n = cols.length, room = LW - GX - (big ? 30 : 14), least = big ? 84 : 32, digits = (S.feet ? 5 : 4) * .57, most = big ? 250 : 130; wide = clamp(room / n * 1.45, big ? 150 : 68, most); cw = Math.min((room - wide) / (n - 1), most * .85); const slide = cw < least; if (slide) cw = (room - wide) / (Math.floor((room - wide) / (least + 5)) + .5); // half a bed at the edge says there is more
    scroller.style.left = GX + 'px'; run.style.width = (n - 1) * cw + wide + (big ? 26 : 13) + 'px'; loom.style.setProperty('--fs', Math.min(big ? 19 : 15, (Math.min(cw, 88) - 4) / digits).toFixed(1) + 'px'); loom.style.setProperty('--fb', Math.min(big ? 28 : 21, (Math.min(wide, 112) - 10) / digits).toFixed(1) + 'px'); if (!slide) slid = 0; loom.classList.toggle('slide', slide);
    cols.forEach((o, j) => { o.bed.setAttribute('aria-valuemax', MAX); dirty.add(j - 1); }); arrange(!first); ground(); need.words = true;
  }
  function ground() {
    const cv = $('ground'), d = dpr(); cv.width = LW * d; cv.height = LH * d; const c = cv.getContext('2d'); c.scale(d, d);
    const g = c.createLinearGradient(0, 0, 0, LH); g.addColorStop(0, '#d3dde5'); g.addColorStop(.55, '#b3c0cd'); g.addColorStop(1, '#8c9cad'); c.fillStyle = g; c.fillRect(0, 0, LW, LH); c.textBaseline = 'middle'; c.textAlign = 'right';
    // a snow slope climbing to the right, drawn in hachures; the heights stand at its edge as on a map
    [[.92, .62, '#c3ced9', 40, .55], [1.04, .5, '#b4c1ce', 900, .8]].forEach(([y0, rise, f, sd, k]) => { let z = sd; const R = () => hash(++z), p = ridge(R, 160, 0, LH * .16), dx = (LW - GX) / (p.length - 1), y = i => LH * y0 - LH * rise * (i / p.length) ** 1.25 + p[i]; c.beginPath(); c.moveTo(GX, LH); p.forEach((_, i) => c.lineTo(GX + i * dx, y(i))); c.lineTo(LW, LH); c.fillStyle = f; c.fill(); for (let i = 1; i < p.length; i++) for (let j = 0; j < 2; j++) { const up = p[i] < p[i - 1], x = GX + (i - 1 + R()) * dx, y1 = y(i) + R() * 4, l = (8 + R() * 30) * k; c.strokeStyle = up ? `rgba(255,255,255,${.1 + .2 * R()})` : `rgba(60,78,100,${.05 + .1 * R()})`; c.lineWidth = .7 + R() * .8; c.beginPath(); c.moveTo(x, y1); c.lineTo(x + (up ? -l * .35 : l * .35), y1 + l); c.stroke(); } });
    const foot = c.createLinearGradient(0, LH - 90, 0, LH - 30); foot.addColorStop(0, '#9dabba00'); foot.addColorStop(1, '#93a2b2'); c.fillStyle = foot; c.fillRect(0, LH - 90, LW, 90); c.fillStyle = '#93a2b2'; c.fillRect(0, LH - 30, LW, 30);
    const st = S.feet ? 2000 / 3.28084 : 1000; for (let k = 0; k * st <= MAX; k++) { const a = k * st, y = Math.round(Y(a)) + .5; c.strokeStyle = 'rgba(16,25,40,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(GX - 5, y); c.lineTo(GX + 3, y); c.stroke(); c.fillStyle = '#1b2636'; c.font = (big ? '16px' : '13px') + ' Sign,sans-serif'; c.fillText(k ? Math.round(S.feet ? a * 3.28084 : a) : S.feet ? '0 ft' : '0 m', GX - 8, y + 1); }
    c.fillStyle = '#1b2636'; c.font = (big ? '17px' : '13px') + ' Sign,sans-serif'; c.fillText('night', GX - 6, LH - (big ? 24 : 28));
    const s = $('scale'), x = s.getContext('2d'); s.width = 150 * d; s.height = 30 * d; x.scale(d, d); for (let i = 0; i < 150; i++) { x.fillStyle = blood(100 - i / 150 * 50); x.fillRect(i, 0, 1.5, 11); } x.fillStyle = '#1b2636'; x.font = '13px Sign,sans-serif'; x.textBaseline = 'top'; ['100%', 'oxygen 75%', '50%'].forEach((t, i) => { x.textAlign = ['left', 'center', 'right'][i]; x.fillText(t, [0, 75, 150][i], 16); });
  }

  /* ----- words ----- */
  const illBtn = $('ill').querySelector('button') || $('ill');
  function words() {
    cols.forEach((o, j) => {
      const i = j - 1, n = night(i), nm = nameOf(i), b = Math.round(n.spo2Mean), a = before && i !== sel && wOf(j) >= 44 && before.o[j] !== undefined ? Math.round(before.o[j]) : b;
      put(o.sign, short(altOf(i))); put(o.hem, (a !== b ? `${a}\u2192${b}%` : b + '%') + (wOf(j) > 125 ? ' oxygen' : '')); const bg = blood(n.spo2Mean); if (o.bg !== bg) o.hem.style.background = o.bg = bg;
      put(o.no, i < 0 ? (nm && wOf(j) > 100 ? ctx.esc(nm) : 'home') : wOf(j) > 100 ? `<b>${i + 1}</b> ${ctx.esc(nm)}` : String(i + 1));
      if (!drag || i === sel) { const at = (k, v) => { if (o[k] !== v) o.bed.setAttribute(k, o[k] = v); };
        at('aria-label', i < 0 ? 'Home' : `Night ${i + 1}${nm ? ', ' + nm : ''}`); at('aria-valuenow', Math.round(altOf(i))); at('aria-valuetext', `${ctx.height(altOf(i))}. Oxygen asleep ${b} percent. ${n.stopsPerHour < 1 ? 'Breathing hardly ever stops' : `Breathing stops ${Math.round(n.stopsPerHour)} times an hour`}. ${ill.perHundred} of 100 people on this trip get mountain sickness.`); }
      const pl = i < 0 ? `One night on the way up, between home and night 1` : `One more night at ${ctx.height(altOf(i))}, after night ${i + 1}`; if (o.pl !== pl) o.plus.setAttribute('aria-label', o.pl = pl), o.plus.title = pl;
    });
    const n = night(sel), nm = nameOf(sel), ox = `<b>${Math.round(n.spo2Mean)}%</b>`, st = n.stopsPerHour < 1 ? `The sleeper breathes evenly all night, and blood oxygen settles at ${ox}.` : air.typ ? `The sleeper stops breathing <b>${Math.round(n.stopsPerHour)} times an hour</b>, for <b>${Math.round(air.typ)} seconds</b>, and blood oxygen sinks to ${ox}.` : `The sleeper\u2019s breath fades away <b>${Math.round(n.stopsPerHour)} times an hour</b>, and blood oxygen sinks to ${ox}.`;
    put($('who'), `<span>${sel < 0 ? 'At home' : 'Night ' + (sel + 1)},</span>${nm ? `<span class="ns-nm">${ctx.esc(nm)}</span><span>,</span>` : ''}<span class="ns-hm">${ctx.height(altOf(sel))}</span>`);
    put($('st'), st); const t = String(ill.perHundred); if (illBtn.firstChild.nodeValue !== t) illBtn.firstChild.nodeValue = t;
    put($('rg'), `${ill.lo} to ${ill.hi}`); put($('gs'), ill.inside === false ? 'Nobody has counted such a trip. We guess' : 'Our best guess is'); const w = before ? before.ill : ill.perHundred; put($('from'), w === ill.perHundred ? '' : `, it was ${w} before`);
    $('say').setAttribute('aria-live', drag ? 'off' : 'polite'); put($('note'), ill.inside === false && ill.why ? ctx.esc(ill.why) : '');
    if (open > -2) slip(open);
    put($('n'), `${N()} night${N() > 1 ? 's' : ''}`); $('less').disabled = N() < 2;
    $('cut').hidden = sel < 0 || N() < 2; put($('next'), sel < 0 ? '' : sel === N() - 1 ? `Then night ${N() + 1}` : 'One more night here'); $('next').hidden = sel < 0;
  }

  /* ----- real places: for the whole trip, and for one bed ----- */
  // one search field; a height typed as a number works too, for a hut no list has
  function field(id, value, placeholder, onPick) {
    const box = picker(ctx, { value, placeholder, onPick: r => { input.__done = input.value; onPick(r); } }), input = box.querySelector('input'); input.id = id; input.removeAttribute('aria-label'); input.enterKeyHint = 'done'; input.__done = value;
    const number = () => { const m = input.value.trim().match(/^(\d[\d,. ]*)\s*(m|metres|meters|ft|feet)?$/i); if (!m || input.value === input.__done) return false; const v = +m[1].replace(/[^\d]/g, ''), ft = m[2] ? /^f/i.test(m[2]) : S.feet; input.__done = input.value; onPick({ name: '', alt: clamp(Math.round(ft ? v / 3.28084 : v), 0, 8849) }); return true; };
    input.addEventListener('focus', () => { input.select(); if (innerHeight - input.getBoundingClientRect().bottom < (big ? 250 : 330)) (input.closest('.ns-plan,.ns-where') || input).scrollIntoView({ block: 'start', behavior: ctx.still ? 'auto' : 'smooth' }); });
    input.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.defaultPrevented || number()) return; const li = box.querySelector('.picklist:not([hidden]) li'); if (li) li.dispatchEvent(new MouseEvent('mousedown', { cancelable: true })); });
    input.addEventListener('blur', number); return { box, input };
  }
  const look = () => { const a = $('say').getBoundingClientRect().top, b = loom.getBoundingClientRect().bottom, fits = b - a < innerHeight - 60; (fits ? $('say') : loom).scrollIntoView({ block: fits ? 'start' : 'end', behavior: ctx.still ? 'auto' : 'smooth' }); }; // sentence and beds together, if the screen has room

  // I live in ..., I am going to ..., and stay so many nights: one flat trip, ready to be bent by hand
  let fh = null, ft = null;
  function plan(show) {
    $('plan').hidden = !show; $('own').setAttribute('aria-expanded', show); if (!show) return; const t = trip(), flat = t.nights.every(n => n.name && n.name === t.nights[0].name) ? t.nights[0].name : '';
    fh = field('ns-home', t.homeName || '', 'your town', r => { forget(); const t = trip(); store.set({ trip: { ...t, home: r.alt, homeName: r.name } }, { settled: true }); if (!ft.input.value) requestAnimationFrame(() => ft.input.focus()); else { fh.input.blur(); look(); } });
    ft = field('ns-to', flat, 'a town, a resort, a height', r => { forget(); const t = trip(); sel = 0; store.set({ trip: { home: t.home, homeName: t.homeName || '', name: r.name || 'My trip', nights: t.nights.map(() => ({ name: r.name, alt: r.alt })), hoursUp: t.hoursUp }, night: 0 }, { settled: true }); ft.input.blur(); look(); });
    $('fh').replaceChildren(fh.box); $('ft').replaceChildren(ft.box);
  }
  $('own').onclick = () => { const show = $('plan').hidden; plan(show); if (show) (fh.input.value ? ft : fh).input.focus(); };
  $('more').onclick = () => { const t = trip(), l = t.nights[N() - 1]; if (N() < 30) { remember(); store.set({ trip: { ...t, nights: [...t.nights, { name: l.name, alt: l.alt }] } }, { settled: true }); } };
  $('less').onclick = () => { const t = trip(); if (N() > 1) { remember(); store.set({ trip: { ...t, nights: t.nights.slice(0, -1) }, night: Math.min(store.get().night, N() - 2) }, { settled: true }); } };
  const top = ns => ns.reduce((b, n, i) => n.alt > ns[b].alt ? i : b, 0), pres = [...live.querySelectorAll('.ns-pre')];
  pres.forEach(b => { b.onclick = () => { const t = ctx.data.trips[b.dataset.id]; forget(); plan(false); const nights = t.nights.slice(0, 30).map(n => ({ ...n })); sel = top(nights); store.set({ trip: { home: t.home, name: t.name, nights, hoursUp: t.hoursUp || 6 }, night: sel }, { settled: true }); }; });
  // which of them is this? It stays marked only while nothing has been moved
  function markTrip() { const t = trip(); let any = false; pres.forEach(b => { const p = ctx.data.trips[b.dataset.id], on = p.name === t.name && p.home === t.home && t.nights.every((n, i) => p.nights[i]?.alt === n.alt); any ||= on; b.setAttribute('aria-pressed', on); }); $('own').classList.toggle('mine', !any); }

  let bed = null; // the field below the beds, for the one bed that is chosen
  function ask() {
    put($('q'), sel < 0 ? 'Where do you live?' : `Where do you sleep on night ${sel + 1}?`); if (bed && document.activeElement === bed.input && bed.i === sel) return; const i = sel;
    bed = field('ns-place', nameOf(i), 'a town, a resort, a camp', r => { const t = trip(); remember(); store.set({ trip: i < 0 ? { ...t, home: r.alt, homeName: r.name } : { ...t, nights: t.nights.map((n, j) => j === i ? { name: r.name, alt: r.alt } : n) } }, { settled: true }); bed.input.blur(); look(); }); bed.i = i; $('q').htmlFor = 'ns-place'; $('pick').replaceChildren(bed.box);
  }
  $('next').onclick = () => { const last = sel === N() - 1; add(sel); if (last) requestAnimationFrame(() => requestAnimationFrame(() => { ask(); bed.input.focus(); })); };
  $('cut').onclick = () => cut(sel);

  /* ----- sky: the line of breath, and the sleeper ----- */
  const scene = $('scene'), geo = {}; let SW = 0, SH = 0, back = null;
  function sizeScene() {
    const b = scene.getBoundingClientRect(), d = dpr(); if (!b.width) return; SW = b.width; SH = b.height; scene.width = SW * d; scene.height = SH * d; geo.d = d; const wide = SW > 799;
    geo.S = wide ? Math.min(SW / 106, SH * .42 / 14.5) : SW / 62; geo.ox = wide ? Math.min(SW * .12, SW - geo.S * 103) : geo.S * 1.6; geo.oy = SH - (wide ? 20 : 12); geo.mx = geo.ox + 9.4 * geo.S; geo.my = geo.oy - 12 * geo.S; geo.pps = wide ? 15 : 8.5; geo.amp = wide ? 27 : clamp(SH * .055, 11, 17); geo.top = wide ? 74 : 48; geo.H = clamp(geo.my - geo.top - 8 - geo.amp * 2.6, 30, SH * .42);
    geo.hist = Math.ceil((SW - geo.mx + geo.H) / geo.pps) + 4; back = document.createElement('canvas'); back.width = scene.width; back.height = scene.height; const c = back.getContext('2d'); c.scale(d, d); mountains(c, SW, SH, geo.oy);
  }
  const air = { t: 0, b: null, prev: null, pp: [], p: [], typ: 0, seed: 5, span: 60 };
  // while a finger drags, only what the sky shows is breathed again, with the same seed, so the written line bends instead of jumping
  function breatheSky(full) { const len = geo.hist + (full ? air.span + 2 : Math.min(air.span + 2, air.t - geo.hist + 4)); air.b = engine.breathe(night(sel), Math.max(full ? 120 : 20, len), { dt: .1, seed: air.seed }); air.p = pausesOf(air.b); air.typ = typical(air.p); if (full) air.prev = null; }
  const at = (b, k, t) => { const f = clamp(t / b.dt, 0, b.n - 1.001), i = f | 0; return b[k][i] + (b[k][i + 1] - b[k][i]) * (f - i); };
  const get = (k, t) => air.prev && t < geo.hist ? at(air.prev, k, t + air.span) : at(air.b, k, Math.max(0, t));
  function skyline(c) {
    const { mx, my, H, pps, amp } = geo, t = air.t, wide = SW > 799, line = u => [mx + u - 34 * (1 - Math.exp(-u / 34)), my - H * (1 - Math.exp(-u / 42))], umax = SW - mx + 40; c.lineCap = c.lineJoin = 'round'; let px = 0, py = 0;
    for (let u = 0; u < umax; u += 1.5) { const T = t - u / pps; if (T < 0) break; const [x, y] = line(u), [x2, y2] = line(u + 1), l = Math.hypot(x2 - x, y2 - y), f = Math.abs(get('flow', T)) / REF, o = get('vol', T) / REF * amp * Math.min(1, u / 50 + .06), X = x + (y2 - y) / l * o, Y0 = y - (x2 - x) / l * o; if (u) { const q = Math.min(1, f * 1.6); if (q > .09 || (u / 4.5 | 0) & 1) { c.strokeStyle = `rgba(238,242,244,${(.35 + .65 * q) * (1 - .55 * u / umax)})`; c.lineWidth = .8 + 1.9 * Math.min(1.2, f); c.beginPath(); c.moveTo(px, py); c.lineTo(X, Y0); c.stroke(); } } px = X; py = Y0; }
    c.fillStyle = '#eef2f4'; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.font = (wide ? 'italic 20px' : 'italic 15px') + ' Plate,serif';
    const say = (a, b) => { const m = (t - (a + b) / 2) * pps, [x, y] = line(m), s = Math.floor(b - a); if (m < 0 || x > SW - 14 || s < PAUSE) return; c.globalAlpha = 1 - .4 * m / umax; c.fillText(s + ' s', x + (m < 30 ? 20 : 0), y - 4); c.globalAlpha = 1; };
    for (const [a, b] of air.p) { if (a > t) break; if (!(b < geo.hist && air.prev)) say(a, Math.min(b, t)); } if (air.prev) for (const [a, b] of air.pp) say(a - air.span, Math.min(b - air.span, geo.hist));
    const w = 10 * pps, x0 = SW - w - (wide ? 32 : 16), yb = geo.top; c.strokeStyle = 'rgba(238,242,244,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, yb - 4); c.lineTo(x0, yb); c.lineTo(x0 + w, yb); c.lineTo(x0 + w, yb - 4); c.stroke(); c.font = (wide ? '15px' : '12px') + ' Sign,sans-serif'; c.fillStyle = '#c3ccd6'; c.fillText('10 seconds', x0 + w / 2, yb - 1);
  }
  function drawScene() { const c = scene.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(back, 0, 0); c.setTransform(geo.d, 0, 0, geo.d, 0, 0); skyline(c); sleeper(c, blood, geo.S, geo.ox, geo.oy, get('vol', air.t) / REF, get('spo2', air.t)); }

  /* ----- two equally healthy sleepers ----- */
  let pair = null, pairStale = true, pairSeen = false; const figs = [...live.querySelectorAll('figure')].map(f => ({ mini: f.querySelector('.ns-mini'), cloth: f.querySelector('.ns-cloth'), name: f.querySelector('strong'), text: f.querySelector('span'), be: f.querySelector('button') }));
  function choosePair() { const c = engine.crowd({ home: S.trip.home, hoursUp: 6, nights: [{ alt: 3500 }, { alt: 4500 }] }, 40, 7).sort((a, b) => a.nights[1].awake.VE - b.nights[1].awake.VE); pair = [c[2].who, c[37].who].map((w, k) => ({ w: { ...w, name: k ? 'the strong breather' : 'the quiet breather' } })); figs.forEach((f, k) => { f.be.onclick = () => { remember(); store.set({ who: S.who === pair[k].w ? engine.person() : pair[k].w }, { settled: true }); }; }); }
  function drawPair() {
    pairStale = false; const i = Math.max(0, sel); put($('ps'), `Night ${i + 1}, ${ctx.height(altOf(i))}. Both are healthy and both made the same climb. What differs most is how hard thin air makes them breathe.`);
    pair.forEach((p, k) => { const f = figs[k], n = p.n = engine.simulateTrip(S.trip, p.w).nights[i]; p.b = engine.breathe(n, 90, { dt: .1, seed: 9 + k }); const L = typical(pausesOf(p.b)), r = f.cloth.getBoundingClientRect(); weaveInto(f.cloth, engine, LUT, REF, n, r.width, r.height, 31 + k, { pitch: 6 }); f.cloth.style.height = '';
      put(f.name, k ? 'The strong breather' : 'The quiet breather'); put(f.text, `Oxygen asleep ${Math.round(n.spo2Mean)}%, falling to ${Math.round(n.spo2Low)}%. ${n.stopsPerHour < 1 ? 'Breathing hardly ever stops' : `Breathing ${L ? `stops for ${Math.round(L)} seconds,` : 'stops or goes shallow'} ${Math.round(n.stopsPerHour)} times an hour`}.`); put(f.be, S.who === p.w ? 'Go back to the usual sleeper' : 'Send this one up the mountain'); });
  }
  function animPair(t) { pair.forEach((p, k) => { const cv = figs[k].mini, d = dpr(), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); const z = w / 42, T = 28 + t % 60; sleeper(c, blood, z, z * 1.2, h - 2, at(p.b, 'vol', T) / REF, at(p.b, 'spo2', T));
    const mx = z * 10.6, my = h - 2 - 12 * z, y = h - 15 * z - 10, A = Math.min(15, (y - 4) / 2.4); c.lineWidth = 1.4; let X = 0, Y0 = 0; for (let u = 0; u < w - mx; u += 1.5) { const q = T - u / 7, e = 1 - Math.exp(-u / 14); if (q < 0) break; const v = at(p.b, 'vol', q) / REF, f = Math.abs(at(p.b, 'flow', q)) / REF, nx = mx + u - 10 * e, ny = my - (my - y) * e - v * A * Math.min(1, u / 30); if (u && (f > .06 || (u / 4.5 | 0) & 1)) { c.strokeStyle = `rgba(238,242,244,${.4 + .6 * Math.min(1, f * 1.6)})`; c.beginPath(); c.moveTo(X, Y0); c.lineTo(nx, ny); c.stroke(); } X = nx; Y0 = ny; } }); }

  /* ----- sound: air that really stops, and a tone that falls with oxygen ----- */
  let AC = null, gain, filt, beep = 0;
  function soundOn() { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); const L = AC.sampleRate * 3, bf = AC.createBuffer(1, L, AC.sampleRate), x = bf.getChannelData(0); let l = 0; for (let i = 0; i < L; i++) { l = .6 * l + .4 * (Math.random() * 2 - 1); x[i] = l; } const s = AC.createBufferSource(); s.buffer = bf; s.loop = true; filt = AC.createBiquadFilter(); filt.type = 'bandpass'; filt.Q.value = .8; gain = AC.createGain(); gain.gain.value = 0; s.connect(filt).connect(gain).connect(AC.destination); s.start(); } AC.resume(); beep = AC.currentTime + .2; }
  function hear() { const f = get('flow', air.t), v = Math.abs(f) < .03 ? 0 : Math.min(1.6, Math.abs(f) / REF), n = AC.currentTime; gain.gain.setTargetAtTime(.34 * v ** 1.3, n, .05); filt.frequency.setTargetAtTime(f > 0 ? 1150 : 620, n, .07); if (n > beep - .03) { const o = AC.createOscillator(), g = AC.createGain(), t = Math.max(n, beep); o.frequency.value = 880 * 2 ** ((get('spo2', air.t) - 100) / 24); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .008); g.gain.setValueAtTime(.045, t + .07); g.gain.linearRampToValueAtTime(0, t + .1); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + .12); beep = t + 1; } }
  $('snd').onclick = () => { const on = !store.get().sound; if (on) soundOn(); store.set({ sound: on }); };

  /* ----- one clock. Work is cut into pieces and taken in turn, so a slow phone skips cloth, never the finger. ----- */
  const need = { sim: false, cloth: false, sky: 2, words: true, paint: true }, turn = ['sim', 'cloth', 'sky', 'words', 'rest']; let cur = 0, rest = -2, worked = 0, seen = true, looping = false, last = 0, slow = 16, odd = false; const workLog = window.__ns = [];
  const cloth = i => { dirty.delete(i); const o = cols[i + 1]; if (!o) return; const h = Math.max(20, LH - o.y + upOf(o) - (big ? 44 : 40)), w = o.w - (big ? 10 : 3), draft = drag && dear * w * h > 6 ? 3 : 1; o.bed.style.height = h + 'px'; const ms = weaveInto(o.cv, engine, LUT, REF, night(i), w, h, o.seed, { lie: lieOf(o), draft }); dear += (ms * draft / (w * h) - dear) * .3; o.draft = draft > 1; };
  let dear = 0; // what a square of cloth costs the engine, in ms
  const others = () => { const lo = Math.floor(slid / cw) - 2, hi = (slid + LW - GX) / cw, q = [...dirty].filter(i => i !== sel).sort((a, b) => a - b), v = q.filter(i => i + 1 >= lo && i + 1 <= hi), l = v.length ? v : drag ? [] : q; return l.find(i => i > rest) ?? l[0]; }; // later nights ripple left to right, those in view first
  const run1 = { sim: () => { if (!need.sim) return false; need.sim = false; compute(); }, cloth: () => { if (!dirty.has(sel)) return false; cloth(sel); }, sky: () => { if (!need.sky) return false; const f = need.sky === 2 && !drag; need.sky = 0; const was = air.typ; breatheSky(f); if (Math.round(was) !== Math.round(air.typ)) need.words = true; need.paint = true; }, words: () => { if (!need.words) return false; need.words = false; count(); words(); }, rest: () => { const i = others(); if (i === undefined) return false; rest = i; cloth(i); } };
  function work(budget) { const t0 = performance.now(); let idle = 0; while (idle < turn.length) { if (run1[turn[cur++ % turn.length]]() === false) idle++; else { idle = 0; if (performance.now() - t0 > budget) break; } } worked = performance.now(); if (drag?.moved) workLog.push(worked - t0); }
  function frame(now) {
    if (!seen && !S.sound) { looping = false; return; } requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; if (!back) return;
    if (store.get() === S && performance.now() - worked > 9) work(drag ? 7 : 12); // when the trip has just changed, the store calls us first
    const moving = !ctx.still || S.sound; if (moving) { air.t += dt; if (air.t > geo.hist + air.span) { air.prev = air.b; air.pp = air.p; air.t -= air.span; air.seed++; air.b = engine.breathe(night(sel), geo.hist + air.span + 2, { dt: .1, seed: air.seed }); air.p = pausesOf(air.b); } }
    slow += (dt * 1000 - slow) * .1; odd = !odd;
    if (skySeen && (moving || need.paint) && !(drag && odd && slow > 20)) { // a slow phone paints the sky every second frame while a finger drags; the bed itself never waits
      need.paint = false; drawScene(); } if (S.sound && AC) hear();
    if (pairSeen && !drag) { if (!pair) choosePair(); if (pairStale) drawPair(); animPair(ctx.still ? 30 : now / 1000); }
  }
  const wake = () => { if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(frame); } };
  let skySeen = true;

  // first picture: the highest bed, so the page opens on the night that comes apart
  if (S.night === 0) sel = top(S.trip.nights); else sel = clamp(S.night, 0, N() - 1);
  compute(); count(); calibrate();
  el.classList.add('ns'); el.replaceChildren(live); sizeScene(); air.t = geo.hist + 8; breatheSky(true); shape(true); select(sel); work(40); drawScene();
  store.on((s, why) => {
    const old = S; S = s; if (why.first) return;
    if (why.trip || why.who) {
      const alts = [s.trip.home, ...s.trip.nights.map(n => n.alt)], n = alts.length; 
      if (!drag && !keyT && performance.now() - mineAt > 400 && alts.join() !== lastAlts.join()) before = { ill: ill.perHundred, o: n === cols.length ? cols.map((_, j) => night(j - 1).spo2Mean) : [] }; // another part of the page moved the trip
      if (performance.now() - mineAt > 400 && why.trip && !drag && !keyT || before === null) cols.forEach(o => { o.root = null; }); // a new trip: old places are gone
      if (n !== cols.length) { compute(); sel = clamp(sel, -1, N() - 1); shape(false); }
      else { let from = why.who ? 0 : alts.findIndex((a, i) => a !== lastAlts[i]); if (from >= 0) { need.sim = true; for (let i = from; i < n; i++) dirty.add(i - 1); if (from === 0) dirty.add(-1); } if (Math.max(...alts) > MAX || (!drag && !keyT && MAX > 6000 && Math.max(...alts) < 5950)) layout(true); else cols.forEach((o, j) => { if (!(drag && drag.i === j - 1)) placeBed(o, alts[j]); }); }
      if (!drag && !keyT) { roots(); markTrip(); if (open > -2) need.words = true; }
      lastAlts = alts; need.words = true; need.sky = Math.max(need.sky, drag ? 1 : 2); pairStale = true;
    }
    if (why.feet && s.feet !== old.feet) { layout(true); pairStale = true; }
    if (why.night && sel >= 0 && s.night !== sel) select(s.night, false); else if (why.trip && !drag && bed && document.activeElement !== bed.input && (bed.i !== sel || bed.input.value !== nameOf(sel))) ask();
    if (why.sound) { if (s.sound && !AC) soundOn(); if (AC) s.sound ? AC.resume() : AC.suspend(); const b = $('snd'); b.textContent = s.sound ? 'Sound off' : 'Listen'; b.setAttribute('aria-label', s.sound ? 'Turn the sound off' : 'Listen to this sleeper'); }
    wake(); if (drag) work(8);
  });
  lastAlts = [S.trip.home, ...S.trip.nights.map(n => n.alt)]; roots(); markTrip(); pres.find(b => b.getAttribute('aria-pressed') === 'true')?.style.setProperty('order', '-1');
  new ResizeObserver(() => { const r = scene.getBoundingClientRect(), l = loom.getBoundingClientRect(); if (Math.abs(r.width - SW) > 1 || Math.abs(r.height - SH) > 1) { sizeScene(); air.t = Math.max(air.t, geo.hist + 6); need.sky = 2; need.paint = true; } if (Math.abs(l.width - LW) > 1 || Math.abs(l.height - LH) > 1) layout(true); pairStale = true; wake(); }).observe(live);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) wake(); }, { rootMargin: '100px' }).observe(live);
  new IntersectionObserver(e => { skySeen = e[0].isIntersecting; }).observe(scene);
  new IntersectionObserver(e => { pairSeen = e[0].isIntersecting; }).observe($('two'));
  scroller.addEventListener('scroll', () => { slid = scroller.scrollLeft; tip(); if (level.classList.contains('on')) showLevel(true); }, { passive: true });
  document.fonts?.load('13px Sign').then(ground); document.fonts?.load('italic 15px Plate').then(() => { need.paint = true; });
  wake();
}
