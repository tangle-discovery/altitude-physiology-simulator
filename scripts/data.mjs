// Reads every small file in data/ and says in words what is wrong with any of them.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const KINDS = readdirSync(join(ROOT, 'data/schema')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
const words = s => (String(s).replace(/\[\[[^|\]]*\|([^\]]*)\]\]/g, '$1').replace(/\[\[n:[^\]]*\]\]/g, '1').trim().match(/\S+/g) || []).length;
const typeOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
const says = { array: 'a list', object: 'an object { }', string: 'text in quotes', number: 'a number', integer: 'a whole number', null: 'null', boolean: 'true or false' };

function checkValue(v, s, path, out, refs) {
  if (s.type) {
    const allowed = [].concat(s.type), t = typeOf(v);
    if (!allowed.some(a => a === t || (a === 'number' && t === 'integer'))) { out.push(`"${path}" should be ${allowed.map(a => says[a]).join(' or ')}, but it is ${says[t]}.`); return; }
  }
  if (s.enum && !s.enum.includes(v)) out.push(`"${path}" is ${JSON.stringify(v)}. It must be one of: ${s.enum.map(x => JSON.stringify(x)).join(', ')}.`);
  if (s.pattern && typeof v === 'string' && !new RegExp(s.pattern).test(v)) out.push(`"${path}" is ${JSON.stringify(v)}, which does not look right. ${s.pattern.startsWith('^http') ? 'Give a full link that starts with https://.' : s.pattern.startsWith('^#') ? 'Give an anchor such as "#night".' : 'Use small letters, digits and single hyphens, for example "my-trip".'}`);
  if (typeof v === 'number') {
    if (s.minimum !== undefined && v < s.minimum) out.push(`"${path}" is ${v}, below the lowest allowed, ${s.minimum}.`);
    if (s.maximum !== undefined && v > s.maximum) out.push(`"${path}" is ${v}, above the highest allowed, ${s.maximum}. Heights are in metres, not feet.`);
  }
  if (s.maxWords && typeof v === 'string' && words(v) > s.maxWords) out.push(`"${path}" has ${words(v)} words. Keep it to ${s.maxWords}.`);
  if (typeof v === 'string') {
    if (v.includes('\u2014')) out.push(`"${path}" holds a long dash. Use a comma, a full stop or a colon.`);
    for (const m of v.matchAll(/\[\[(.*?)\]\]/g)) {
      const p = m[1].match(/^p:([a-z0-9-]+)\|(.+)$/), n = m[1].match(/^n:([a-z0-9-]+)(?:\|.*)?$/);
      if (p) refs.push(['sources', p[1], path]); else if (n) refs.push(['numbers', n[1], path]);
      else out.push(`"${path}" has a mark I cannot read: [[${m[1]}]]. Write [[p:source-id|the number]] or [[n:number-id]].`);
    }
    if (s.uses && v) refs.push([s.uses, v, path]);
  }
  if (Array.isArray(v)) {
    if (s.minItems && v.length < s.minItems) out.push(`"${path}" needs at least ${s.minItems} entry.`);
    if (s.maxItems && v.length > s.maxItems) out.push(`"${path}" has ${v.length} entries, more than ${s.maxItems}.`);
    const it = s.items || {}; v.forEach((x, i) => checkValue(x, s.uses ? { ...it, uses: s.uses } : it, `${path}[${i}]`, out, refs));
  } else if (typeOf(v) === 'object') {
    for (const r of s.required || []) if (!(r in v)) out.push(`"${path ? path + '.' : ''}${r}" is missing.`);
    for (const [k, x] of Object.entries(v)) checkValue(x, (s.properties || {})[k] || {}, path ? `${path}.${k}` : k, out, refs);
  }
}

export function load() {
  const data = {}, problems = [], refs = [];
  for (const kind of KINDS) {
    data[kind] = {};
    const schema = JSON.parse(readFileSync(join(ROOT, 'data/schema', kind + '.json'), 'utf8')), dir = join(ROOT, 'data', kind);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
      const file = `data/${kind}/${f}`; let item;
      try { item = JSON.parse(readFileSync(join(dir, f), 'utf8')); }
      catch (e) { problems.push(`${file}: this is not valid JSON. ${e.message}. A missing comma or quote is the usual cause.`); continue; }
      const out = [], r = [];
      checkValue(item, schema, '', out, r);
      if (item.id && item.id !== f.slice(0, -5)) out.push(`the file is called ${f} but its "id" is "${item.id}". Make them the same.`);
      out.forEach(o => problems.push(`${file}: ${o}`));
      r.forEach(([k, id, path]) => refs.push([file, k, id, path]));
      data[kind][item.id || f.slice(0, -5)] = item;
    }
  }
  const used = {};
  for (const [file, k, id, path] of refs) {
    if (!data[k]?.[id]) problems.push(`${file}: "${path}" points to ${k.replace(/s$/, '')} "${id}", but data/${k}/${id}.json does not exist.`);
    else ((used[k] ||= {})[id] ||= new Set()).add(file);
  }
  return { data, problems, used };
}
