// Ten past three: one sleeper at the height of the visitor's bed, breathing with engine.breathe in real time.
// The seconds of quiet are counted from the computed flow. Nothing here draws a breath the engine did not compute.
const PAUSE = 4;      // seconds without flow before this part calls it a pause
const SWELL = 2.2;    // the chest is drawn moving this many times as far as in life, and the page says so
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), S = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- the sleeper: a height field in centimetres, head at 0, lit once by the moon and once by a lamp
function spline(pts) {
  const n = pts.length, m = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0] || 1); });
  return x => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const [a, ya] = pts[i], [b, yb] = pts[i + 1], h = b - a, t = (x - a) / h, u = t * t, v = u * t;
    return ya * (2 * v - 3 * u + 1) + m[i] * h * (v - 2 * u + t) + yb * (3 * u - 2 * v) + m[i + 1] * h * (v - u);
  };
}
const REST = [[33, 12.4], [36, 13.6], [38.6, 15], [39.8, 17.9], [42, 19.2], [46, 20.9], [53, 22.2], [60, 22.2], [70, 21], [82, 19.6], [95, 19], [110, 18.6], [128, 18.8], [142, 19], [156, 15.5], [168, 14], [176, 19], [180, 20.5], [184, 17], [188, 6], [190, 0]];
const outline = spline([[-1.2, 4], [-.6, 8], [.6, 12.4], [2.6, 16], [5.5, 18.3], [8.4, 19.2], [10, 19.7], [10.9, 19.3], [11.7, 18.9], [13, 20.1], [14.6, 21.8], [15.3, 21.9], [15.9, 20.9], [16.3, 19.8], [17, 19.8], [17.6, 20.25], [18.15, 19.6], [18.7, 20.05], [19.6, 19.1], [20.8, 19.7], [21.8, 19.5], [22.8, 18], [23.6, 16], [24.8, 14.2], [26.5, 13.3], [28.2, 13.6], [30, 12.6], ...REST]);
const cheek = spline([[-1.2, 4], [-.6, 8], [.6, 12.4], [2.6, 16], [5.5, 18.2], [8.4, 18.9], [11, 18.3], [13.5, 18], [16, 18.1], [19, 18], [21.3, 17.8], [22.6, 16.8], [23.6, 15.2], [24.8, 14], [26.5, 13.2], [28.2, 13.4], [30, 12.6], ...REST]);
const G = (x, y, a, b, r, s) => Math.exp(-(((x - a) / r) ** 2 + ((y - b) / s) ** 2));
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const ridge = (x, y) => 1 - Math.abs(2 * noise(x, y) - 1);
const pillow = x => x < -19 || x > 33 ? -9 : 9.6 * Math.max(0, 1 - (Math.abs(x - 7) / 26) ** 3) ** .6 - 2.8 - 2.6 * G(x, 0, 9, 0, 9, 9);
function near(x, y) { // [height of the surface toward us in cm, how light the stuff is]
  const s = cheek(x), c = outline(x), p = pillow(x);
  if (y < p && x < 33) return [9 + 3 * Math.sqrt(Math.min(1, (p - y) / 5)) + .35 * ridge(x * .16 + y * .1, y * .2 + x * .05), .42];
  if (y > c || x < -1.2) return null;
  const head = 1 - S(21.5, 25.5, x), cloth = S(-.4, .4, x - (39.4 + 1.1 * Math.sin(y * .35) + .6 * noise(y * .4, 3)));
  const D = 7.4 * head + (1 - head) * (5.2 + S(30, 40, x) * 12), mid = s * .42, rim = s - mid + .9 * head + .02;
  if (y > s) return [D * Math.sqrt(1 - ((s - mid) / rim) ** 2) * Math.sqrt(Math.max(0, (c - y) / (c - s + .01))), .95];
  const t = y > mid ? (y - mid) / rim : (mid - y) / (mid + 5); let d = D * Math.sqrt(Math.max(0, 1 - t * t)), al = .95;
  if (x < 29) { // eye, nose, mouth, ear, jaw, hair
    d += -1.15 * G(x, y, 11.6, 16.6, 1.7, 1.3) + .75 * G(x, y, 11.7, 16.7, .95, .62) - .35 * G(x, y, 12.1, 16.1, 1.2, .16) + .7 * G(x, y, 15.1, 18.7, .8, .8) - .7 * G(x, y, 18.1, 18.4, .5, 1.2) + .35 * G(x, y, 15, 14, 4, 2.6);
    const e = Math.hypot((x - 12.6) / 3.1, (y - 9.6) / 1.9); d += .9 * Math.exp(-(((e - .85) / .28) ** 2)) - .5 * Math.exp(-((e / .5) ** 2));
    d -= 1.5 * S(1.6, -2.6, y - 7.2 - (x - 14.5) * .98) * S(12.5, 19, x) * S(29, 22.5, x);
    const hr = S(.7, -.9, x - (4.6 + (19 - y) * .26 + 4.6 * G(y, 0, 11.6, 0, 2.3, 9) + .5 * noise(y * .6, 7))) * S(.95, 1.15, e), w = Math.atan2(y - 7, x - 15) * 9;
    if (hr > 0) { d += hr * (.45 + .16 * ridge(w * 2.2, x * .12 + y * .1) + .07 * ridge(w * 6, x * .2)); al = al * (1 - hr) + hr * (.17 + .1 * noise(w * 5, x * .3)); }
  }
  if (cloth > 0) { // a turned-down sheet, then the striped wool of a hut blanket
    const X = x + .9 * Math.sin(y * .22 + 1) + 1.4 * (noise(y * .12, x * .05) - .5), wool = S(-.3, .3, X - 50), st = (a, b) => S(-.25, .25, X - a) * S(.25, -.25, X - b);
    const f = 1.6 * ridge(x * .05 + y * .045, y * .085 - x * .018) ** 2 + .8 * ridge(x * .12 - y * .07, y * .12 + x * .03) + .1 * hash(Math.floor(x * 2.2), Math.floor(y * 2.2)) * wool + .35 * ridge(x * .5 + y * .1, y * .16) * (1 - wool);
    d += cloth * (1.2 + f * S(39, 52, x) + wool * .7); al = .95 * (1 - cloth) + cloth * ((1 - wool) * .95 + wool * (.2 + .62 * Math.min(1, st(55, 59) + st(61, 62.2) + st(64.2, 65.4) + st(150, 154) + st(156, 157.2))));
  } else if (x > 28) al = .6;
  return [d, al];
}
function plate(k, from, to) {
  const top = 25, bot = -5, w = Math.round((to - from) * k), h = Math.round((top - bot) * k), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h), e = .12;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = from + i / k, y = top - j / k, a = near(x, y); if (!a) continue;
    const nb = (b, f) => !b ? f : b[0] - a[0] > .7 ? a : b, r = nb(near(x + e, y), [0]), u = nb(near(x, y + e), [a[0] - e * 3]), l = nb(near(x - e, y), [a[0] - e]), n = nb(near(x, y - e), a);
    let nx = (l[0] - r[0]) / (2 * e), ny = (n[0] - u[0]) / (2 * e); const q = 1 / Math.hypot(nx, ny, 1); nx *= q; ny *= q;
    const A = a[1] * (.93 + .14 * hash(i, j)) * (.15 + .85 * S(-5, 7, y)), m = Math.max(0, -.38 * nx + .86 * ny + .12 * q) ** 1.5 * .62 * A, p = Math.max(0, .1 * nx + .12 * ny + .98 * q) ** 3 * .055 * A * (1 - .6 * S(30, 75, x)), o = (j * w + i) * 4;
    im.data[o] = 255 * Math.sqrt(m * .6 + p * 1.5); im.data[o + 1] = 255 * Math.sqrt(m * .74 + p * .72); im.data[o + 2] = 255 * Math.sqrt(m * 1.02 + p * .3);
    im.data[o + 3] = 255 * S(-5, -1, y) * S(-18, -13, x) * (y < pillow(x) ? 1 : S(0, 1.4 / k, outline(x) - y));
  }
  g.putImageData(im, 0, 0); return { c, w, h, k, from, top, bot };
}
const lift = x => Math.exp(-(((x - 50) / 12) ** 2)) + 1.25 * Math.exp(-(((x - 72) / 14) ** 2)); // cm for each half litre, chest and belly
function lay(g, P, x0, y, vol) { // y = the mattress. The head lies still, the blanket is stretched column by column
  const split = Math.round((30 - P.from) * P.k), k = P.k; g.drawImage(P.c, 0, 0, split, P.h, x0, y - P.top * k, split, P.h);
  for (let i = split; i < P.w; i += 2) { const x = P.from + i / k, up = P.top * k * (1 + lift(x) * SWELL * vol / .5 / outline(x)), wd = Math.min(2, P.w - i); g.drawImage(P.c, i, 0, wd, P.h, x0 + i, y - up, wd + .6, up - P.bot * k); }
}

// ---------- the breath: pauses are runs of the engine's own flow that stay near zero
export function listenTo(b, seconds = 90) {
  const loud = Float32Array.from(b.flow, Math.abs).sort()[Math.floor(b.n * .9)] || .3, thr = .08 * loud, all = [], dt = b.dt; let q = 0;
  for (let i = 1; i <= b.n; i++) { if (i < b.n && Math.abs(b.flow[i]) < thr) continue; if ((i - q) * dt >= PAUSE && q > 1 && i < b.n) all.push({ from: q * dt, to: i * dt, s: (i - q) * dt }); q = i + 1; }
  const first = all.find(p => p.from > 12 && p.from < b.n * dt - seconds + 9), t0 = first ? first.from - 9 : 0, o = Math.round(t0 / dt), n = Math.min(b.n - o, Math.round(seconds / dt)), end = n * dt;
  const cut = a => a.slice(o, o + n), spo2 = cut(b.spo2), flow = cut(b.flow); let ins = 0, on = false; for (let i = 0; i < b.n; i++) { if (!on && b.flow[i] > thr) { on = true; ins++; } else if (on && b.flow[i] < -thr) on = false; }
  const pauses = all.map(p => ({ from: p.from - t0, to: p.to - t0, s: p.s })).filter(p => p.from >= 0 && p.to < end);
  let lag = null; if (pauses[0]) { let lo = Math.round(pauses[0].from / dt); for (let i = lo; i < Math.min(n, (pauses[0].to + 25) / dt); i++) if (spo2[i] < spo2[lo]) lo = i; lag = lo * dt - pauses[0].to; }
  return { dt, n, seconds: end, vol: cut(b.vol), flow, spo2, thr, pauses, all, lag, longest: Math.max(0, ...all.map(p => p.s)), rate: ins / (b.n * dt / 60), asked: b.n * dt / 60 };
}
function breathSound(B, sr) { // moving air is noise: higher going in, lower going out, silent when the flow is
  const N = Math.round(B.seconds * sr), y = new Float32Array(N); let s = 99, l = 0, d = 0, l2 = 0, d2 = 0, r = 0, r2 = 0, A = 0, q = 0, q2 = 0, fl = 1, inn = true, pk = .01;
  for (let i = 0; i < N; i++) {
    if (i % 32 === 0) { const p = i / sr / B.dt, j = Math.min(B.n - 2, p | 0), f = B.flow[j] + (B.flow[j + 1] - B.flow[j]) * (p - j), a = Math.min(1.8, Math.abs(f) / .45); inn = f > 0; A = a ** 1.35;
      q = 2 * Math.sin(Math.PI * (inn ? 900 + 500 * a : 430 + 180 * a) / sr); q2 = 2 * Math.sin(Math.PI * (inn ? 2300 : 1200) / sr); fl = 1 + .22 * a * Math.sin(2 * Math.PI * (inn ? 31 : 24) * i / sr + 2 * Math.sin(i / sr * 5)); }
    s = s * 1664525 + 1013904223 | 0; const w = s / 2147483648; l += q * d; d += q * (w - l - .62 * d); l2 += q2 * d2; d2 += q2 * (w - l2 - .9 * d2); r += .004 * (w - r); r2 += .02 * (r - r2);
    y[i] = A * fl * (d * .26 + d2 * (inn ? .1 : .05)) * (inn ? 1 : .8) + r2 * .1; pk = Math.max(pk, Math.abs(y[i]));
  }
  for (let i = 0; i < N; i++) y[i] *= Math.min(1, i / sr / .4, (N - 1 - i) / sr / .4) * Math.min(1, .8 / pk) * 1.3;
  return y;
}
const pitch = sat => 440 * 2 ** ((sat - 80) / 12); // one semitone lower for every point of oxygen
function probeSound(B, sr) { const N = Math.round(B.seconds * sr), y = new Float32Array(N), L = Math.round(sr * .11); for (let t = 0; t + 1 < B.seconds; t++) { const f = pitch(B.spo2[Math.min(B.n - 1, Math.round(t / B.dt))]), o = Math.round(t * sr); for (let i = 0; i < L; i++) y[o + i] = .11 * Math.sin(2 * Math.PI * f * i / sr) * Math.min(1, i / 60) * (1 - i / L); } return y; }

export function loop(el, ctx) {
  el.innerHTML = `<div class="loop"><p class="loop-cap" aria-hidden="true"></p>
    <button type="button" class="loop-pad" aria-label="Breathe along. Press each time you breathe in."><canvas></canvas></button>
    <div class="loop-ctl"><button type="button" class="loop-b" data-a="sound"></button><button type="button" class="loop-b" data-a="probe"></button></div>
    <p class="loop-you" aria-live="polite">Press the sleeper each time you breathe in, and breathe along.</p>
    <div class="loop-bed"><button type="button" data-a="less" aria-label="The night before">&#8592;</button><p aria-live="polite"></p><button type="button" data-a="more" aria-label="The next night">&#8594;</button></div>
    <div class="loop-say"></div></div>`;
  const $ = q => el.querySelector(q), cap = $('.loop-cap'), cv = $('canvas'), g = cv.getContext('2d'), E = ctx.engine;
  let B, N, P = null, W = 0, H = 0, R = 1, seen = false, key = '', stale = true, probe = false, loud = false, taps = [], t0 = performance.now(), wait = 0, last = '', drawn = false;
  let ac = null, src = [], gB, gP, a0 = 0, playing = false;
  const now = () => playing ? (ac.currentTime - a0) % B.seconds : ((performance.now() - t0) / 1000) % B.seconds;

  function compute() {
    const s = ctx.store.get(), i = clamp(s.night, 0, s.trip.nights.length - 1); N = E.simulateTrip(s.trip, s.who).nights[i];
    B = listenTo(E.breathe(N, 420, { dt: .05, seed: 3 + i })); stale = false; t0 = performance.now(); taps = []; drawn = false; words(); if (playing) { hush(); sound(); }
  }
  function words() {
    const s = ctx.store.get(), ns = s.trip.nights, i = clamp(s.night, 0, ns.length - 1), b = ns[i], h = ctx.height(b.alt), n = Math.round(N.stopsPerHour), top = ns.reduce((m, x, j) => x.alt > ns[m].alt ? j : m, 0);
    $('.loop-bed p').innerHTML = `${ns.length > 1 ? `Night ${i + 1} of ${ns.length}. ` : ''}${ctx.esc(b.name || 'Your bed')}, <b>${h}</b>`;
    $('[data-a=less]').disabled = i === 0; $('[data-a=more]').disabled = i === ns.length - 1; $('[data-a=sound]').textContent = loud ? 'Sound is on. Turn it off' : 'Hear them breathe'; $('[data-a=sound]').setAttribute('aria-pressed', loud);
    $('[data-a=probe]').textContent = probe ? 'Finger probe is on' : 'Add a finger probe'; $('[data-a=probe]').setAttribute('aria-pressed', probe);
    const f = [];
    if (B.pauses.length) {
      f.push(`<p class="loop-big">A healthy sleeper in this bed stops about <b>${n} times an hour</b>. Every <b>${Math.round(N.cycle)} seconds</b> the round begins again: big breaths, small breaths, quiet.${B.all.length * 60 / B.asked > 1.5 * n ? ' You are hearing a ragged stretch, where they come thicker than that.' : ''}</p>`);
      f.push(`<p>The longest quiet in these ${Math.round(B.asked)} minutes is ${Math.round(B.longest)} seconds. Waking with a gasp is the breath coming back. It is ordinary up here. Being short of breath that stays when you sit up is not: <a href="#sick">go here</a>.</p>`);
      if (B.lag > 1.5) f.push(`<p>Watch the oxygen. It is lowest about ${Math.round(B.lag)} seconds <em>after</em> they breathe again, because the blood needs that long to reach the finger.</p>`);
    } else {
      f.push(`<p class="loop-big">In this bed the breathing ${n >= 1 ? 'swells and sinks but never goes quiet for long' : 'stays even'}. We listened for ${Math.round(B.asked)} minutes and found no quiet of ${PAUSE} seconds.</p>`);
      if (top !== i) f.push(`<p><button type="button" class="loop-b" data-a="top">Lie down in your highest bed, ${ctx.esc(ns[top].name || '')} ${ctx.height(ns[top].alt)}</button></p>`);
      else f.push('<p>Move this bed up the mountain at the top of the page and listen again.</p>');
    }
    f.push(`<p class="fine">Computed, not recorded: one healthy adult. ${N.stopsPerHour >= 1 ? 'Real people differ widely: at 3,400 m one study counted ' + ctx.rich('[[p:lombardi-2013|40 stops an hour in men and 2 in women]]') + '. ' : ''}A quiet here means ${PAUSE} seconds or more without air moving. The chest is drawn moving ${SWELL} times as far as in life. The probe drops one semitone for each point of oxygen; it is not a heartbeat.</p>`);
    $('.loop-say').innerHTML = f.join('');
  }
  function fit() {
    W = el.clientWidth; if (!W) return; R = Math.min(2, devicePixelRatio || 1); const full = W > 760, span = full ? 206 : 104, k = W * R / span; H = Math.round(W / span * 26 + 130);
    cv.width = W * R; cv.height = H * R; cv.style.height = H + 'px'; P = plate(k, -16, full ? 190 : 88); drawn = false;
  }
  function draw(t, v) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); const y = (H - 122) * R; lay(g, P, 0, y, v); g.setTransform(R, 0, 0, R, 0, 0);
    const back = ctx.still ? 0 : 24, fwd = ctx.still ? Math.min(60, B.seconds) : 2, x = s => W * (s - t + back) / (back + fwd), base = H - 60, from = Math.max(0, t - back), to = ctx.still ? fwd : t;
    for (let s = from; s < to; s += .5) { const [r, a, b] = E.bloodColour(B.spo2[Math.min(B.n - 1, Math.round(s / B.dt))]); g.fillStyle = `rgb(${r},${a},${b})`; g.fillRect(x(s), base + 8, x(s + .5) - x(s) + 1, 12); }
    g.strokeStyle = '#eef2f4'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); for (let s = from; s <= to; s += .1) g.lineTo(x(s), base - B.vol[Math.min(B.n - 1, Math.round(s / B.dt))] * 40); g.stroke();
    g.font = '17px Sign,sans-serif'; g.fillStyle = '#eef2f4'; g.textAlign = 'center';
    for (const p of B.pauses) { const a = Math.max(p.from, from), b = Math.min(p.to, to); if (b - p.from > 2.5 && b > a) g.fillText(`${t < p.to && !ctx.still ? Math.floor(b - p.from) : Math.round(p.s)} s`, clamp((x(a) + x(b)) / 2, 20, W - 20), base - 10); }
    for (const m of taps) if (m <= t && x(m) > 0) { g.beginPath(); g.moveTo(x(m), base + 22); g.lineTo(x(m) - 7, base + 34); g.lineTo(x(m) + 7, base + 34); g.fill(); }
    if (!ctx.still) { g.textAlign = 'left'; g.fillText(`oxygen at the finger ${Math.round(B.spo2[Math.min(B.n - 1, Math.round(t / B.dt))])}%`, 0, H - 5); }
  }
  function caption(t) {
    if (last === 'Lie still.' && t < 1.5) return; const p = B.pauses.find(p => t > p.from + 1.6 && t < p.to), a = B.pauses.find(p => t >= p.to && t < p.to + 3.6), f = B.flow[Math.min(B.n - 1, Math.round(t / B.dt))]; let c = last;
    if (p) { const n = Math.floor(t - p.from); c = n < 3 ? 'Nothing.' : `Nothing.\n${n} seconds.`; } else if (a) c = 'There.\nThey start again.'; else if (f > B.thr) c = 'In'; else if (f < -B.thr) c = 'Out'; else if (/^(There|Nothing)/.test(c)) c = 'Out';
    if (c !== last) { last = c; cap.textContent = c; cap.classList.toggle('quiet', !!p); }
  }
  function frame() {
    if (!seen) return; requestAnimationFrame(frame); if (!B || !P) return;
    if (ctx.still) { if (!drawn) { drawn = true; draw(0, 0); if (!playing) cap.textContent = B.pauses[0] ? `Nothing.\n${Math.round(B.pauses[0].s)} seconds.` : 'In, and out.'; } if (playing) caption(now()); return; }
    const t = now(); draw(t, B.vol[Math.min(B.n - 1, Math.round(t / B.dt))]); caption(t);
  }
  function sound() {
    try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } ac.resume(); const sr = 16000, add = (y, v) => { const b = ac.createBuffer(1, y.length, sr); b.copyToChannel(y, 0); const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = b; s.loop = true; a.gain.value = 0; a.gain.linearRampToValueAtTime(v, ac.currentTime + .3); s.connect(a).connect(ac.destination); src.push(s); return a; };
    const at = now(); gB = add(breathSound(B, sr), 1); gP = add(probeSound(B, sr), probe ? 1 : 0); src.forEach(s => s.start(0, at)); a0 = ac.currentTime - at; playing = true;
  }
  function hush() { if (!playing) return; t0 = performance.now() - now() * 1000; playing = false; for (const a of [gB, gP]) { a.gain.cancelScheduledValues(ac.currentTime); a.gain.setTargetAtTime(0, ac.currentTime, .05); } const old = src; src = []; old.forEach(s => s.stop(ac.currentTime + .4)); }
  const mind = () => { if (seen && !stale && loud && !document.hidden) { if (!playing) sound(); } else hush(); };

  // Only one sleeper may be heard at a time, or the quiet is not quiet: listening here turns the page's other sound off, and the other way round.
  function listen(yes) { loud = yes; if (yes) { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { loud = false; } if (ctx.store.get().sound) ctx.store.set({ sound: false }); } words(); mind(); }

  el.addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a, s = ctx.store.get(); if (!a) return;
    if (a === 'sound') listen(!loud);
    if (a === 'probe') { probe = !probe; if (playing) gP.gain.setTargetAtTime(probe ? 1 : 0, ac.currentTime, .05); else if (probe && !loud) listen(true); words(); }
    if (a === 'less') ctx.store.set({ night: s.night - 1 }); if (a === 'more') ctx.store.set({ night: s.night + 1 });
    if (a === 'top') { cap.scrollIntoView({ block: 'center', behavior: ctx.still ? 'auto' : 'smooth' }); ctx.store.set({ night: s.trip.nights.reduce((m, x, j, n) => x.alt > n[m].alt ? j : m, 0) }); }
  });
  $('.loop-pad').onclick = () => {
    const t = now(); if (taps.length && t < taps[taps.length - 1]) taps = []; taps.push(t); if (ctx.still) return void ($('.loop-you').textContent = 'Slow is enough.');
    const m = taps.slice(-6); $('.loop-you').textContent = m.length < 4 ? ['In.', 'And in.', 'Once more.'][m.length - 1] : `You: ${Math.round(60 * (m.length - 1) / (m[m.length - 1] - m[0]))} breaths a minute. The sleeper: ${Math.round(B.rate)}. You do not have to match.`;
  };
  ctx.store.on((s, why) => {
    if (why.sound && s.sound && loud) { loud = false; }
    const k = JSON.stringify([s.trip.home, s.trip.nights.map(n => n.alt), s.night, s.who]); if (B && (why.sound || why.feet || why.trip)) words(); if (k !== key) { key = k; stale = true; clearTimeout(wait); if (seen) wait = setTimeout(() => { compute(); mind(); }, 200); } else mind();
  });
  new IntersectionObserver(es => { const was = seen; seen = es[es.length - 1].isIntersecting; if (seen && !was) { if (!P) fit(); if (stale) compute(); else if (!playing) t0 = performance.now(); requestAnimationFrame(frame); } mind(); }, { threshold: 0 }).observe(el.firstElementChild);
  document.addEventListener('visibilitychange', mind); let rs = 0; addEventListener('resize', () => { if (el.clientWidth === W) return; clearTimeout(rs); rs = setTimeout(fit, 150); });
  cap.textContent = 'Lie still.'; const hold = el.clientWidth, sp = hold > 760 ? 206 : 104; cv.style.height = Math.round(hold / sp * 26 + 130) + 'px';
  el.loopPart = { get B() { return B; }, get N() { return N; }, now, breathSound, probeSound };
}
