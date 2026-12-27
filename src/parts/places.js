// "Where do you live, and where do you sleep each night?" A search over the places file, so a visitor brings a real journey.
// Nothing typed here leaves the page; the list is baked in.
let ROWS = null;
function rows(ctx) {
  if (ROWS) return ROWS;
  ROWS = ctx.data.places.split('\n').filter(Boolean).map(line => {
    const m = line.match(/^(.*?),([A-Z]{2}),([A-Z]*),(-?\d+),(\d+)$/); if (!m) return null;
    return { name: m[1], country: m[2], region: m[3], alt: +m[4], people: +m[5], key: (m[1] + ' ' + m[2]).toLowerCase() };
  }).filter(Boolean);
  return ROWS;
}
const COUNTRY = { NP: 'Nepal', PE: 'Peru', BO: 'Bolivia', CH: 'Switzerland', AT: 'Austria', EC: 'Ecuador', TZ: 'Tanzania', IT: 'Italy', FR: 'France', CL: 'Chile', AR: 'Argentina', IN: 'India', US: 'USA', CN: 'China', BT: 'Bhutan', PK: 'Pakistan', MX: 'Mexico', CO: 'Colombia', KE: 'Kenya', KG: 'Kyrgyzstan', TJ: 'Tajikistan', ET: 'Ethiopia', ES: 'Spain', DE: 'Germany', GE: 'Georgia', RU: 'Russia', JP: 'Japan' };
export const where = r => [r.region, COUNTRY[r.country] || r.country].filter(Boolean).join(', ');
export function search(ctx, q, n = 8) {
  q = q.trim().toLowerCase(); if (q.length < 2) return [];
  const all = rows(ctx), out = [];
  for (const r of all) {
    const i = r.key.indexOf(q); if (i < 0) continue;
    out.push({ r, rank: (i === 0 ? 0 : r.name.toLowerCase().startsWith(q) ? 1 : 2) - Math.min(0.9, r.people / 2e6) });
  }
  out.sort((a, b) => a.rank - b.rank);
  return out.slice(0, n).map(o => o.r);
}
// A small typed-search box that calls back with a chosen {name, alt}. Keyboard first.
export function picker(ctx, { onPick, placeholder = 'a town, a resort, a camp', value = '' }) {
  const box = document.createElement('div'); box.className = 'pick';
  box.innerHTML = `<input type="text" class="pickin" autocomplete="off" spellcheck="false" aria-label="${placeholder}" placeholder="${placeholder}" value="${ctx.esc(value)}"><ul class="picklist" role="listbox" hidden></ul>`;
  const input = box.querySelector('.pickin'), list = box.querySelector('.picklist'); let hits = [], active = -1;
  const close = () => { list.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); };
  const draw = () => {
    hits = search(ctx, input.value);
    if (!hits.length) return close();
    list.innerHTML = hits.map((r, i) => `<li role="option" id="pk${i}" class="${i === active ? 'on' : ''}"><b>${ctx.esc(r.name)}</b> <span>${ctx.esc(where(r))}</span><em>${ctx.height(r.alt)}</em></li>`).join('');
    list.hidden = false; input.setAttribute('aria-expanded', 'true');
    [...list.children].forEach((li, i) => { li.onmousedown = e => { e.preventDefault(); pick(i); }; });
  };
  const pick = i => { const r = hits[i]; if (!r) return; input.value = r.name; close(); onPick({ name: r.name, alt: r.alt }); };
  input.oninput = draw;
  input.onkeydown = e => {
    if (e.key === 'ArrowDown') { active = Math.min(hits.length - 1, active + 1); draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { active = Math.max(0, active - 1); draw(); e.preventDefault(); }
    else if (e.key === 'Enter') { if (active >= 0) { pick(active); e.preventDefault(); } }
    else if (e.key === 'Escape') close();
  };
  input.onblur = () => setTimeout(close, 120);
  return box;
}
