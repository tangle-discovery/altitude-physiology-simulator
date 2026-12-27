// node scripts/build.mjs : data + engine + src -> sources.csv, answers.json, knowledge.md, page/index.html
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { load, ROOT } from './data.mjs';
import { bundle } from './bundle.mjs';
const { data, problems, used } = load();
if (problems.length) { console.log('Fix these first:'); problems.forEach(p => console.log('  ' + p)); if (!process.argv.includes('--anyway')) process.exit(1); }
const at = p => join(ROOT, p), read = p => readFileSync(at(p), 'utf8');
const src = data.sources, csv = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const numberText = id => { const n = data.numbers[id]; return n ? (typeof n.value === 'object' ? n.say : `${n.value}${n.unit && /^[%°]/.test(n.unit) ? n.unit : ''}`) : id; };
export const plain = s => String(s ?? '').replace(/\[\[p:[^|\]]+\|([^\]]+)\]\]/g, '$1').replace(/\[\[n:([a-z0-9-]+)\|([^\]]+)\]\]/g, '$2').replace(/\[\[n:([a-z0-9-]+)\]\]/g, (_, id) => numberText(id));

// validation tables name sources too
const extra = {};
for (const dir of ['validation', 'validation/data']) if (existsSync(at(dir))) for (const f of readdirSync(at(dir))) if (/\.(csv|json|md)$/.test(f)) {
  const t = readFileSync(at(`${dir}/${f}`), 'utf8'); for (const id in src) if (t.includes(id)) (extra[id] ||= new Set()).add(`${dir}/${f}`);
}
const rows = Object.values(src).sort((a, b) => a.id < b.id ? -1 : 1);
writeFileSync(at('sources.csv'), 'id,cite,title,year,link,design,n,who,found,read,used_in\n' + rows.map(s => {
  const where = [...(used.sources?.[s.id] || []), ...(extra[s.id] || [])].map(f => f.replace(/^data\//, '').replace(/\.json$/, '')).sort();
  return [s.id, s.cite, s.title, s.year, s.link, s.design, s.n, s.who, s.found, s.read, where.join('; ')].map(csv).join(',');
}).join('\n') + '\n');
const ans = Object.values(data.answers);
writeFileSync(at('answers.json'), JSON.stringify(ans.map(a => ({ id: a.id, question: plain(a.q), answer: plain(a.a), sources: a.sources.map(id => ({ id, cite: src[id]?.cite, link: src[id]?.link })), place: `page/index.html${a.place}` })), null, 1) + '\n');
const places = { night: 'In the night', trip: 'While you plan', sick: 'When somebody feels ill', lung: 'At the lung', blood: 'At the blood', brain: 'At the brain', kidney: 'At the kidney', people: 'Among the other sleepers', check: 'Where we check ourselves' };
let md = '# The knowledge that is not in the leaflet\n\nWritten by `node scripts/build.mjs` from the small files in `data/knowledge/`. Each item says where on the page a visitor meets it.\n';
for (const [k, title] of Object.entries(places)) {
  const items = Object.values(data.knowledge).filter(i => i.when.place === k); if (!items.length) continue;
  md += `\n## ${title}\n`;
  for (const i of items) md += `\n**${plain(i.say)}** (${i.kind})\n\n${plain(i.why)}\n\nMet at: page/index.html#${k}${i.when.min_alt ? `, from ${i.when.min_alt} m` : ''}${i.when.night ? `, night ${i.when.night}` : ''}. Sources: ${i.sources.map(s => src[s] ? `[${src[s].cite}](${src[s].link})` : s).join('; ')}. File: data/knowledge/${i.id}.json\n`;
}
writeFileSync(at('knowledge.md'), md);
console.log(`sources.csv ${rows.length}, answers.json ${ans.length}, knowledge.md ${Object.keys(data.knowledge).length}`);

if (existsSync(at('src/build-page.mjs'))) {
  const { page } = await import('../src/build-page.mjs');
  mkdirSync(at('page'), { recursive: true });
  const html = await page({ data, read, at, plain, bundle });
  writeFileSync(at('page/index.html'), html);
  const mb = statSync(at('page/index.html')).size / 2 ** 20; console.log(`page/index.html ${mb.toFixed(2)} MB`);
  if (mb > 7) { console.log('The page is over 7 MB. Something has to go.'); process.exit(1); }
}
