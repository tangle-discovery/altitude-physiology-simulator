// Reads the data, makes the store, and starts each part when it comes near the screen.
import * as engine from '../engine/index.js';
import { makeStore, height } from './store.js';
import { rich, cites, esc, KIND } from './words.js';
import { parts } from './parts/index.js';

export function start() {
  const read = id => JSON.parse(document.getElementById(id).textContent);
  const data = read('data'), art = read('art'), first = data.trips['cusco-inca-trail'] || data.trips['everest-base-camp'] || Object.values(data.trips)[0];
  const store = makeStore({ trip: fromHash() || { home: first?.home ?? 200, name: first?.name, nights: (first?.nights || [{ name: 'Lodge', alt: 2800 }]).slice(0, 8), hoursUp: 6 }, night: 0, who: engine.person(), feet: false, sound: false });
  const ctx = { engine, data, art, store, esc, rich: t => rich(t, data), cites: ids => cites(ids, data), height: m => height(m, store.get().feet), still: matchMedia('(prefers-reduced-motion: reduce)').matches };
  window.__ctx = ctx;
  const go = el => { if (el.dataset.on) return; el.dataset.on = 1; const p = parts[el.dataset.part]; if (p) try { p(el, ctx); } catch (e) { console.error(el.dataset.part, e); } };
  const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); go(e.target); } }), { rootMargin: '600px' });
  document.querySelectorAll('.part').forEach((el, i) => i ? near.observe(el) : go(el));
  document.querySelectorAll('.knows').forEach(el => knows(el, ctx));
  const feet = document.getElementById('feet');
  feet.onclick = () => store.set({ feet: !store.get().feet });
  store.on(s => { feet.setAttribute('aria-pressed', s.feet); feet.textContent = s.feet ? 'Metres' : 'Feet'; feet.setAttribute('aria-label', s.feet ? 'Show heights in metres' : 'Show heights in feet'); feet.title = s.feet ? 'Show heights in metres' : 'Show heights in feet'; });
  sheet(ctx);
}

// trip in the address after the #, so a link can carry it; the part after # is never sent to a server
export const toHash = t => '#go=' + [t.home, ...t.nights.map(n => `${Math.round(n.alt)}~${encodeURIComponent(n.name || '')}`)].join('_');
function fromHash() {
  const m = location.hash.match(/^#go=(-?\d+)_(.+)$/); if (!m) return null;
  const nights = m[2].split('_').map(x => { const [a, n] = x.split('~'); return { alt: Math.max(0, Math.min(8849, +a || 0)), name: decodeURIComponent(n || '').slice(0, 40) }; });
  return nights.length ? { home: +m[1], nights: nights.slice(0, 30), hoursUp: 6 } : null;
}

// Things old hands know, met beside the hour they belong to. Those that need more height than this trip has stay out of the way.
function knows(el, ctx) {
  const all = Object.values(ctx.data.knowledge).filter(k => k.when.place === el.dataset.knows); if (!all.length) return;
  const kinds = { craft: 'what guides do', mistake: 'the mistake everyone makes once', feel: 'how it feels', dispute: 'still argued about', cue: 'the cue that works', wish: 'what people wish they had been told' };
  let shown = 3;
  const draw = () => {
    const top = Math.max(...ctx.store.get().trip.nights.map(n => n.alt)), fit = all.filter(k => !k.when.min_alt || k.when.min_alt <= top + 300);
    el.innerHTML = fit.slice(0, shown).map(k => `<details class="know"><summary><i>${kinds[k.kind]}</i> ${ctx.rich(k.say)}</summary><p>${ctx.rich(k.why)}</p><p class="src">${ctx.cites(k.sources)}</p></details>`).join('') + (fit.length > shown ? `<button type="button" class="more">${fit.length - shown} more from old hands</button>` : '');
    const b = el.querySelector('.more'); if (b) b.onclick = () => { const n = shown; shown = 99; draw(); el.querySelectorAll('summary')[n]?.focus(); };
  };
  let last = 0; ctx.store.on(s => { const top = Math.max(...s.trip.nights.map(n => n.alt)); if (Math.abs(top - last) > 250) { last = top; draw(); } });
}

// The slip that opens under any marked number and says what it is.
function sheet(ctx) {
  const el = document.getElementById('sheet'); let from = null;
  const close = () => { el.hidden = true; from?.focus(); from = null; };
  document.addEventListener('click', e => {
    const b = e.target.closest('.mk');
    if (!b) { if (!el.hidden && !el.contains(e.target)) close(); return; }
    e.preventDefault(); from = b; const { k, id } = b.dataset, d = ctx.data;
    if (k === 'p') { const s = d.sources[id]; if (!s) return;
      el.innerHTML = `<p class="what p">Published</p><h3 id="sheet-t">${esc(s.cite)}</h3><p>${esc(s.found)}</p><p class="fine">${esc(s.design)}${s.n ? `, ${s.n.toLocaleString('en-US')} people` : ''}. ${esc(s.who)}. We read the ${s.read === 'secondary' ? 'finding through another paper' : s.read}.</p><p><a href="${esc(s.link)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></p>`;
    } else { const n = d.numbers[id]; if (!n) return;
      el.innerHTML = `<p class="what ${k}">${KIND[k][0].toUpperCase() + KIND[k].slice(1)}</p><h3 id="sheet-t">${esc(n.say)}</h3>${n.script ? `<p class="fine">Recompute it: <code>${esc(n.script)}</code></p>` : ''}${n.why ? `<p>${esc(n.why)}</p>` : ''}${n.settle ? `<p>What would settle it: ${esc(n.settle)}</p>` : ''}`;
    }
    el.insertAdjacentHTML('beforeend', '<button type="button" class="shut">Close</button>'); el.querySelector('.shut').onclick = close; el.hidden = false; el.querySelector('.shut').focus({ preventScroll: true });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) close(); });
}
