// Puts page.html, style.css, fonts, pictures, data, engine and parts into one file. Called by scripts/build.mjs.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
export async function page({ data, read, at, bundle }) {
  const b64 = p => readFileSync(at(p)).toString('base64');
  const mime = { woff2: 'font/woff2', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' };
  const uri = p => `data:${mime[p.split('.').pop()]};base64,${b64(p)}`;
  // only the sources that something points to travel with the page
  const slim = {}; for (const k in data) if (k !== 'studies') slim[k] = data[k];
  slim.onePerson = Object.values(data.studies).filter(s => s.use === 'one-person' && s.caught_of_100_ill != null)
    .map(s => ({ id: s.id, test: s.test, place: s.place, caught: s.caught_of_100_ill, cleared: s.cleared_of_100_well, checked: s.checked_on_new_people, n: s.n, source: s.source, notes: s.notes }));
  if (existsSync(at('validation/results.json'))) slim.results = JSON.parse(read('validation/results.json'));
  if (existsSync(at('validation/illness-results.json'))) slim.illnessResults = JSON.parse(read('validation/illness-results.json'));
  if (existsSync(at('validation/frontier-results.json'))) slim.frontierResults = JSON.parse(read('validation/frontier-results.json'));
  slim.places = read('data/places.csv').trim().split('\n').slice(1).join('\n');
  const parts = readdirSync(at('src/parts')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
  const css = [read('src/style.css'), ...parts.filter(p => existsSync(at(`src/parts/${p}.css`))).map(p => read(`src/parts/${p}.css`))].join('\n')
    .replace(/url\((fonts\/[\w-]+\.woff2)\)/g, (_, f) => `url(${uri('src/' + f)})`);
  const js = bundle(at('src/main.js'), 'Page');
  const pageHtml = read('src/page.html');
  // every picture in art/baked travels under its file name, json beside it, BUT only if the code names it:
  // an unused render (a work in progress) must not inflate the page. A file is in if its name appears in the js or the html.
  const art = {}, dir = at('art/baked');
  if (existsSync(dir)) for (const f of readdirSync(dir)) {
    const base = f.replace(/\.(webp|png|jpg|json)$/, '');
    if (!(js.includes(f) || pageHtml.includes(f) || js.includes("'" + base + ".") || js.includes('"' + base + '.'))) continue;
    if (/\.(webp|png|jpg)$/.test(f)) art[f] = uri('art/baked/' + f); else if (f.endsWith('.json')) art[f] = JSON.parse(read('art/baked/' + f));
  }
  const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
  const { firstWords } = await import('./words.js');
  return pageHtml
    .replace('/*CSS*/', () => css)
    .replace(/<!--POSTER-->/g, () => art['poster-phone.webp'] ? `<picture><source media="(min-width:800px)" srcset="${art['poster-wide.webp'] || art['poster-phone.webp']}"><img src="${art['poster-phone.webp']}" alt=""></picture>` : '')
    .replace('<!--TEXT-->', () => firstWords(data))
    .replace('<!--FONT-LICENCES-->', () => ['Hind', 'OldStandardTT'].map(font => '<pre style="white-space:pre-wrap">' + read('src/fonts/OFL-' + font + '.txt').replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>').join(''))
    .replace('/*DATA*/', () => json(slim))
    .replace('/*ART*/', () => json(art))
    .replace('/*JS*/', () => js);
}
