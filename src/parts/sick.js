// "I feel ill up here": for somebody tired and ill, perhaps in the dark, perhaps landing here first.
// Order: danger signs, the bed, the hour it began, what fits and what does not, then tomorrow night.
// A marked danger sign puts everything under it away. This part says what fits. It never says what the reader has.
import { picker } from './places.js';
const CDC = 'cdc-yellow-book-altitude', clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const USUAL = 2450, LOWER = 2000; // metres. USUAL is the CDC's line. Between the two the page only says "sometimes lower".

// The signs come from data/signs. FIRST are asked at once. Every other brain (hace) and lung (hape) sign stays VISIBLE, never folded,
// because the earliest lung sign (slow uphill, a dry cough) comes before breathlessness at rest. Only the dangers that are not about
// altitude (a clot, cold, low salt, low sugar) fold under one button. The look-alikes that can wait come last.
const FIRST = ['hace-unsteady', 'hace-muddled', 'hape-breathless-at-rest', 'other-carbon-monoxide', 'other-stroke'];
const DANGER = s => s.of === 'hace' || s.of === 'hape' || /monoxide|stroke|clot|cold|sodium|sugar/.test(s.id);
export function signs(data) {
  const all = Object.values(data.signs || {});
  const moreAlt = all.filter(s => (s.of === 'hace' || s.of === 'hape') && !FIRST.includes(s.id));
  const moreOther = all.filter(s => /clot|cold|sodium|sugar/.test(s.id) && !FIRST.includes(s.id));
  return { first: FIRST.map(id => data.signs?.[id]).filter(Boolean), moreAlt, moreOther, more: [...moreAlt, ...moreOther], alike: all.filter(s => s.of === 'other' && !DANGER(s)) };
}
const bare = t => String(t || '').replace(/\[\[[pn]:[^|\]]+\|([^\]]+)\]\]/g, '$1');
const brief = (t, max = 112) => { let out = ''; for (const x of bare(t).match(/[^.?!]+[.?!]+/g) || [bare(t)]) { if (out && (out + x).length > max) break; out += x; } return out.trim(); }; // whole sentences only

const HOURS = [['before', 'Before I came up'], ['h0', 'In the first 2 hours here'], ['h2', '2 to 12 hours after I arrived'], ['h12', '12 to 24 hours after'], ['d2', 'On the second or third day'], ['d4', 'Later, and I have not slept higher since']];

export function sick(el, ctx) {
  const { first: lead, moreAlt, moreOther, more, alike } = signs(ctx.data), danger = [...lead, ...more], sign = id => ctx.data.signs?.[id], E = ctx.engine, first = Object.values(ctx.data.trips).find(t => t.id === 'everest-base-camp') || Object.values(ctx.data.trips)[0];
  const on = {}; let hour = null, mine = false;
  const row = s => `<label class="sick-row"><input type="checkbox" value="${ctx.esc(s.id)}"><span><b>${ctx.esc(s.name)}</b>${s.plain ? `<span class="sick-sub">${ctx.esc(brief(s.plain))}</span>` : ''}</span></label><div class="sick-do" data-do="${ctx.esc(s.id)}" hidden></div>`;
  el.innerHTML = `<div class="sick"><h2 id="t-sick" tabindex="-1">You feel ill up here</h2>
    <p class="sick-lead">${ctx.rich('Most headaches up here are the ordinary mountain kind, and [[p:cdc-yellow-book-altitude|usually ease in a day or two]] if you sleep no higher. A few signs are different, and they mean come down tonight. So look at these first, in yourself or in whoever you are worried about, and touch any that is true now.')}</p>
    <div class="sick-act" role="alert"></div>
    <div class="sick-call" hidden><b>Getting help, from a hut at night:</b> wake the warden, lodge staff or your guide first, and ask them for the local rescue or emergency number. A travel insurer's emergency line can arrange a descent or a doctor. Tell whoever you reach where you are and how high, and ${ctx.rich('[[p:luks-2024|do not let the ill one go down alone]]')}.</div>
    <div class="sick-list">${lead.map(row).join('') || '<p>The warning signs are not on file.</p>'}</div>
    ${sign('hace-unsteady')?.test ? `<p class="sick-try"><b>Not sure? Try it.</b> ${ctx.rich(sign('hace-unsteady').test)}</p>` : ''}
    ${moreAlt.length ? `<p class="sick-sub2">And these brain and lung signs, which can come on more slowly. The first lung sign is often only being slow and short of breath going uphill, before any rest brings it on.</p><div class="sick-list">${moreAlt.map(row).join('')}</div>` : ''}
    ${moreOther.length ? `<details class="sick-more"><summary>${moreOther.length} more dangers that are not about altitude but still cannot wait</summary><div class="sick-list">${moreOther.map(row).join('')}</div></details>` : ''}
    <button type="button" class="sick-b" data-a="none">None of these</button>
    <p class="sick-away" hidden>The rest is put away while a danger sign is marked. The hour it began does not matter now. Marked by mistake? Touch it again.</p>
    <div class="sick-rest">
      <section aria-labelledby="sick-1"><h3 id="sick-1" tabindex="-1">How high is your bed tonight?</h3>
        <p class="sick-h" aria-live="polite"></p>
        <div class="sick-step"><button type="button" data-a="lower"><b aria-hidden="true">&#8722;</b> lower</button><button type="button" data-a="higher">higher <b aria-hidden="true">+</b></button></div>
        <input class="sick-range" type="range" min="0" max="6000" step="50" aria-label="Height of your bed tonight">
        <div class="sick-pick"><p>Or type the place:</p></div>
        <div class="sick-ans" data-ans="bed" aria-live="polite"></div></section>
      <section aria-labelledby="sick-2"><h3 id="sick-2">When did your head begin to hurt?</h3>
        <div class="sick-hours" role="radiogroup" aria-labelledby="sick-2">${HOURS.map(([k, t]) => `<label class="sick-row"><input type="radio" name="sick-hour" value="${k}"><span><b>${t}</b></span></label>`).join('')}</div>
        <div class="sick-ans" data-ans="hour" aria-live="polite"></div></section>
      <section aria-labelledby="sick-3"><h3 id="sick-3">What feels the same and is not altitude</h3><p>Touch what is true.</p><div class="sick-list">${alike.map(row).join('')}</div></section>
      <section aria-labelledby="sick-4" class="sick-sum"></section>
      <section aria-labelledby="sick-5"><h3 id="sick-5">Tomorrow night</h3><div class="sick-next"></div></section>
    </div></div>`;
  const $ = q => el.querySelector(q), $$ = q => [...el.querySelectorAll(q)], range = $('.sick-range');
  const same = (t, u) => u && t.home === u.home && t.nights.length === Math.min(8, u.nights.length) && t.nights.every((n, i) => n.alt === u.nights[i].alt);
  const own = s => mine || !same(s.trip, first);
  const at = s => clamp(s.night, 0, s.trip.nights.length - 1);

  // The first height set here, on the example trip, becomes a trip of one bed. On the visitor's own trip it moves the bed of the night they are in.
  function setBed(alt, name) {
    const s = ctx.store.get(), i = at(s); alt = clamp(Math.round(alt / 10) * 10, 0, 6000);
    if (!own(s)) { mine = true; return ctx.store.set({ trip: { home: Math.min(200, alt), nights: [{ name: name || 'Your bed', alt }], hoursUp: 6 }, night: 0 }); }
    mine = true; ctx.store.set({ trip: { ...s.trip, nights: s.trip.nights.map((n, j) => j === i ? { ...n, alt, name: name || (Math.abs(n.alt - alt) > 60 ? 'Your bed' : n.name) } : n) } });
  }
  const nowAlt = () => { const s = ctx.store.get(); return own(s) ? s.trip.nights[at(s)].alt : 3000; };
  const step = d => setBed(own(ctx.store.get()) ? Math.round(nowAlt() / 50) * 50 + d : 3000);
  let find = null; const place = () => { find?.remove(); find = picker(ctx, { onPick: p => setBed(p.alt, p.name), placeholder: 'a town, a hut, a camp' }); $('.sick-pick').append(find); };

  // What fits, what does not. [kind, text]: fits, maybe, not.
  function weigh(s) {
    const out = [], h = own(s) ? s.trip.nights[at(s)].alt : null;
    const bed = h === null ? null : h >= USUAL ? ['fits', `Your bed is at ${ctx.height(h)}. This headache is [[p:${CDC}|common from about ${ctx.height(USUAL)}]].`] : h >= LOWER ? ['maybe', `Your bed is at ${ctx.height(h)}. The usual line is [[p:${CDC}|about ${ctx.height(USUAL)}, and sometimes lower]].`] : ['not', `Your bed is at ${ctx.height(h)}, well below the [[p:${CDC}|${ctx.height(USUAL)}]] where this headache becomes common. Look for another reason.`];
    const began = { before: ['not', 'It began before you came up, so height did not start it.'], h0: ['maybe', `That is early. The usual start is [[p:${CDC}|2 to 12 hours]] after arriving.`], h2: ['fits', `[[p:${CDC}|2 to 12 hours]] after arriving is the usual time. Other things can start then too.`], h12: ['fits', `A little late, and still common: it often starts [[p:${CDC}|during or after the first night]].`], d2: ['maybe', `That is late. Altitude headache starts [[p:${CDC}|within 3 days]] of arriving.`], d4: ['not', sign('ams-late-start') ? `More than [[p:${CDC}|3 days]] at one height. ${sign('ams-late-start').plain} ${sign('ams-late-start').do_now}` : `More than [[p:${CDC}|3 days]] at one height. Look for another reason.`] }[hour] || null;
    return { bed, began, all: [bed, began, ...alike.filter(x => on[x.id]).map(x => [/infection/.test(x.id) ? 'not' : 'also', `${x.name}. ${x.do_now}`])].filter(Boolean) };
  }
  const SIGN = { fits: ['+', 'fits'], maybe: ['?', 'could be'], not: ['\u2260', 'does not fit'], also: ['=', 'feels the same'] };
  const line = ([k, t]) => `<p class="sick-l"><span class="sick-g" aria-hidden="true">${SIGN[k][0]}</span><span><i>${SIGN[k][1]}</i> ${ctx.rich(t)}</span></p>`;
  const ticks = n => `<svg class="sick-hund" viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden="true">${Array.from({ length: 100 }, (_, i) => `<path d="M${i * 4 + 2} 26V${i < n ? 1 : 21}"/>`).join('')}</svg>`;

  function tomorrow(s) {
    if (!own(s)) return '<p>Set the height of your bed above, and this compares staying, going down and going on up.</p>';
    const i = at(s), t = { ...s.trip, nights: s.trip.nights.slice(0, i + 1) }, h = t.nights[i].alt, next = s.trip.nights[i + 1], go = next && next.alt > h + 50 ? next : { alt: Math.min(6000, h + 400), name: '' }, low = Math.max(0, h - 500);
    const opt = [['Go down', low, ''], ['Stay', h, ''], ['Go on up', go.alt, go.name]].map(([word, alt, name]) => { const T = { ...t, nights: [...t.nights, { alt, name: name || word }] }, r = E.illness(T); return { word, alt, name, T, r, n: Math.round(r.byNight ? r.byNight[i + 1] : r.perHundred) }; });
    const up = opt[2], spare = E.spareNight(up.T).filter(x => x.insertAt === i + 1)[0], R = Math.round, cuts = spare ? R(up.r.perHundred) - R(spare.perHundred) : 0;
    return `<p>How many of 100 people who follow your plan feel ill on that night. They started out well and you did not, so this is not your own chance.</p>
      ${opt.map(o => `<div class="sick-opt"><p><b>${o.word}</b> ${o.word === 'Stay' ? 'at' : 'to'} ${o.name ? ctx.esc(o.name) + ', ' : ''}${ctx.height(o.alt)}</p><p class="sick-n">${ctx.rich(`[[n:illness-model|${o.n}]]`)} <span>of 100</span></p>${ticks(o.n)}</div>`).join('')}
      ${spare ? `<p>One more night at ${ctx.height(h)} before going up: ${cuts >= 1 ? `${R(spare.perHundred)} of 100 ill at the worst of the trip, instead of ${R(up.r.perHundred)}` : 'it hardly moves these counts'}.</p>` : ''}
      <p class="fine">A tall mark is one ill person. These counts are loose: at the worst of the trip up, ${R(up.r.perHundred)} could be ${R(up.r.lo)} to ${R(up.r.hi)}. ${up.r.inside ? '' : ctx.esc(up.r.why)} ${t.nights.length === 1 ? `Counted from a home at ${ctx.height(t.home)}. ` : ''}<a href="#trip">Set your own nights</a></p>
      <p>${ctx.rich(`The travel doctors' rule is [[p:${CDC}|never sleep higher while you feel ill]]. If you get worse while you rest, go down: [[p:luks-2024|300 to 1,000 m]] is usually enough, and not alone.`)}</p>`;
  }
  function draw(s) {
    const marked = danger.filter(x => on[x.id]); $('.sick').classList.toggle('sick-now', !!marked.length);
    for (const x of [...danger, ...alike]) { const d = $(`[data-do="${CSS.escape(x.id)}"]`); if (d.hidden === !!on[x.id]) { d.hidden = !on[x.id]; d.innerHTML = on[x.id] ? `<p>${ctx.rich(x.do_now)}</p>${x.test ? `<p class="sick-sub"><i>To check:</i> ${ctx.rich(x.test)}</p>` : ''}<p class="src">${ctx.cites(x.sources)}</p>` : ''; } }
    // the loudest words are the first sentence of what the marked signs say to do, air first, then rescue, then down
    const rank = x => /monoxide/.test(x.id) ? 0 : x.of === 'other' ? 1 : x.of === 'hape' ? 2 : 3, lung = marked.some(x => x.of === 'hape');
    const say = [...new Set([...marked].sort((a, b) => rank(a) - rank(b)).filter(x => !(lung && x.of === 'hace')).map(x => (/monoxide/.test(x.id) ? brief(x.do_now, 60) : bare(x.do_now).match(/^[^.:]+/)[0] + '.')))].join(' ') + (marked.length ? ' Do not wait for morning.' : '');
    if ($('.sick-act').textContent !== say) $('.sick-act').textContent = say;
    $('.sick-call').hidden = !marked.length;
    $('.sick-rest').hidden = !!marked.length; $('.sick-away').hidden = !marked.length; $('[data-a=none]').hidden = !!marked.length; if (marked.length) return;
    const h = nowAlt(), w = weigh(s), n = own(s) ? s.trip.nights[at(s)] : null; range.value = h; range.setAttribute('aria-valuetext', n ? ctx.height(h) : 'not set yet');
    $('.sick-h').innerHTML = n ? `${ctx.height(h)}${n.name && n.name !== 'Your bed' ? ` <span>${ctx.esc(n.name)}${s.trip.nights.length > 1 ? `, night ${at(s) + 1} of your trip` : ''}</span>` : ''}` : '<span>Not set yet. Touch higher or lower.</span>';
    $('[data-ans=bed]').innerHTML = w.bed ? line(w.bed) : ''; $('[data-ans=hour]').innerHTML = w.began ? line(w.began) : '';
    const has = k => w.all.filter(x => x[0] === k), fits = [...has('fits'), ...has('maybe')], nots = has('not'), also = has('also');
    $('.sick-sum').innerHTML = `<h3 id="sick-4">${w.all.length ? 'Put together' : 'What to expect'}</h3>${w.all.length ? `<p class="sick-verdict">${nots.length && fits.length ? `${nots.length === 1 ? 'One thing does' : `${nots.length} things do`} not fit altitude. Take ${nots.length === 1 ? 'it' : 'them'} seriously first.` : nots.length ? 'Little here points to altitude.' : also.length ? 'It could be altitude, and it could be what you marked. Treat it as altitude until it has gone.' : has('fits').length === 2 ? 'The height and the hour both fit altitude. That does not rule out other things.' : 'It could be altitude.'}</p>` : ''}${[...nots, ...also].filter(x => x !== w.bed && x !== w.began).map(line).join('')}
      ${sign('ams-headache')?.test ? `<p><b>This hour.</b> ${ctx.rich(sign('ams-headache').test)}</p>` : ''}
      <p><b>By tomorrow.</b> ${ctx.rich(`If it is altitude and you sleep no higher, it usually settles in [[p:${CDC}|12 to 48 hours]].`)} ${sign('ams-getting-worse') ? 'If it is worse in the morning: ' + ctx.rich(sign('ams-getting-worse').do_now) : ''}</p>
      <p><b>Tell the person beside you now</b>, so they watch how you walk, talk and breathe. This page says what fits. It cannot say what you have.</p>
      <p class="sick-net"><b>Get someone tonight even if nothing above is ticked</b>, if the ill one is a young child, if they are sick more than once or cannot keep water down, or if a worry will not leave you. A young child cannot say how they feel, so watch them closely. Wake the hut warden, or call a local doctor or mountain rescue. ${ctx.rich('[[p:luks-2024|Going down is the surest treatment, and nobody should go down alone]].')}</p>
      <p class="sick-net"><b>And ask if it is the mountain at all.</b> A headache and sickness in a warm, closed room can be ${ctx.rich('[[p:nhs-carbon-monoxide|fumes from a stove or heater]]')}, or an infection, or a migraine. Those sit under <i>What feels the same and is not altitude</i>, just above.</p>`;
    $('.sick-next').innerHTML = tomorrow(s);
  }
  const go = q => { const t = $(q); t.scrollIntoView({ behavior: ctx.still ? 'auto' : 'smooth', block: 'start' }); t.focus({ preventScroll: true }); };
  el.addEventListener('change', e => { const t = e.target; if (t.type === 'checkbox') { on[t.value] = t.checked; const y = t.getBoundingClientRect().top; draw(ctx.store.get()); scrollBy({ top: t.getBoundingClientRect().top - y, behavior: 'instant' }); } else if (t.type === 'radio') { hour = t.value; draw(ctx.store.get()); } });
  range.oninput = () => setBed(+range.value);
  // Whoever taps the link must land here. Parts above still grow after the jump, so hold the place until they are done or the reader moves.
  function land() {
    const box = document.getElementById('sick'), main = box.parentElement; let done = false; const put = () => { if (!done) scrollTo({ top: box.getBoundingClientRect().top + scrollY - 46, behavior: 'instant' }); };
    const ro = new ResizeObserver(put), end = () => { done = true; ro.disconnect(); for (const n of ['pointerdown', 'wheel', 'touchstart', 'keydown']) removeEventListener(n, end, true); };
    for (const n of ['pointerdown', 'wheel', 'touchstart', 'keydown']) addEventListener(n, end, { capture: true, passive: true }); ro.observe(main); put(); $('#t-sick').focus({ preventScroll: true }); setTimeout(put, 400); setTimeout(end, 4000);
  }
  document.addEventListener('click', e => { if (e.target.closest?.('a[href="#sick"]')) setTimeout(land, 0); });
  let k = 0, r = 0; const stop = () => { clearTimeout(k); clearInterval(r); };
  for (const b of $$('.sick-step button')) { const d = b.dataset.a === 'higher' ? 50 : -50; let held = false; b.onpointerdown = () => { held = false; k = setTimeout(() => { held = true; r = setInterval(() => step(d), 90); }, 450); }; b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.oncontextmenu = e => e.preventDefault(); b.onclick = () => { if (!held) step(d); held = false; }; }
  $('[data-a=none]').onclick = () => go('#sick-1');
  place(); ctx.store.on((s, why) => { if (why.feet) place(); draw(s); });
  if (location.hash === '#sick') land();
}
