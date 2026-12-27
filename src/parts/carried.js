// Going up with something already going on. 24 conditions, each as honest about the gap as about the finding.
// A hollow ring marks the ones nobody has really studied, so a missing answer is visible, not hidden.
export function carried(el, ctx) {
  const list = Object.values(ctx.data.conditions).sort((a, b) => a.name.localeCompare(b.name));
  const gap = c => (c.unknown || []).length >= Math.max(1, (c.known || []).length);
  el.innerHTML = `<div class="casearch"></div><ul class="calist" id="calist"></ul>
    <p class="fine"><span class="cadot gap"></span> means we found little or nothing studied for people like this going up. That gap is the finding.</p>`;
  const ul = el.querySelector('#calist');
  const card = c => `<li class="caitem" data-name="${ctx.esc((c.name + ' ' + c.asked).toLowerCase())}">
    <button type="button" class="carow" aria-expanded="false"><span class="cadot ${gap(c) ? 'gap' : ''}" aria-hidden="true"></span><span class="can">${ctx.esc(c.name)}</span></button>
    <div class="cabody" hidden>
      <p class="caq">${ctx.esc(c.asked)}</p>
      <p class="cashort">${ctx.rich(c.short)}</p>
      ${block('What is known', c.known, ctx)}
      ${block('What nobody has settled', c.unknown, ctx, true)}
      ${block('Worth asking your own doctor', c.ask, ctx)}
      ${block('For you, go down if', c.go_down, ctx)}
      ${c.left_out ? `<p class="caout"><b>Left out of the studies:</b> ${ctx.rich([].concat(c.left_out).join(' '))}</p>` : ''}
      <p class="src">${ctx.cites(c.sources)}</p>
    </div></li>`;
  ul.innerHTML = list.map(card).join('');
  ul.querySelectorAll('.carow').forEach(b => b.onclick = () => { const x = b.nextElementSibling, open = !x.hidden; x.hidden = open; b.setAttribute('aria-expanded', !open); });
  // a plain filter box
  const box = document.createElement('input'); box.type = 'search'; box.className = 'cabox'; box.placeholder = 'migraine, pregnancy, asthma, heart...'; box.setAttribute('aria-label', 'Find a condition');
  el.querySelector('.casearch').append(box);
  box.oninput = () => { const q = box.value.trim().toLowerCase(); ul.querySelectorAll('.caitem').forEach(li => { li.hidden = q && !li.dataset.name.includes(q); }); };
}
const block = (title, arr, ctx, gap) => (arr && arr.length) ? `<div class="cablock${gap ? ' cagap' : ''}"><h4>${title}</h4>${arr.map(t => `<p>${ctx.rich(t)}</p>`).join('')}</div>` : '';
