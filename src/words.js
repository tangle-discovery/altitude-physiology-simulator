// Marks in text become buttons that open their source. One place for every number on the page.
//   [[p:source-id|87%]]  published    [[n:number-id]]  computed, measured or assumed, from data/numbers
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const KIND = { p: 'published', c: 'computed', m: 'measured', a: 'assumed' };
const show = n => typeof n.value === 'object' ? n.say : `${n.value}${n.unit ? (/^[%°]/.test(n.unit) ? '' : ' ') + n.unit : ''}`;
export function rich(text, data) {
  return esc(text).replace(/\[\[p:([a-z0-9-]+)\|(.+?)\]\]/g, (_, id, t) => mark('p', id, t))
    .replace(/\[\[n:([a-z0-9-]+)(?:\|(.+?))?\]\]/g, (_, id, t) => { const n = data.numbers[id]; return n ? mark(n.kind[0], id, t || show(n)) : esc(t || id); });
}
export const mark = (k, id, text) => `<button type="button" class="mk ${k}" data-k="${k}" data-id="${esc(id)}">${text}<span class="vh">, ${KIND[k]}, open source</span></button>`;
export const cites = (ids, data) => (ids || []).filter(id => data.sources[id]).map(id => mark('p', id, esc(data.sources[id].cite))).join(' ');
// What stands in the page as text before any script runs: the hours, then the questions people type.
export function firstWords(data) {
  const hours = Object.values(data.hours).sort((a, b) => a.order - b.order);
  return hours.map(h => `<section class="hour ${h.light}" id="${h.id}" aria-labelledby="t-${h.id}"><p class="clock">${esc(h.clock)}</p><h2 id="t-${h.id}">${esc(h.title)}</h2><p class="lead">${rich(h.lead, data)}</p><div class="part" data-part="${esc(h.part)}"></div>${(h.after || []).map(t => `<p>${rich(t, data)}</p>`).join('')}<div class="knows" data-knows="${h.knows || ''}"></div>${h.deeper?.length ? `<details class="deeper"><summary>Look closer</summary>${h.deeper.map(t => `<p>${rich(t, data)}</p>`).join('')}</details>` : ''}</section>`).join('\n');
}
