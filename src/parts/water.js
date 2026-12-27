// The two that can kill in a day, and the things that look like altitude but are not. Signs come from data/signs.
// No colour-only meaning: each danger is named in words, with how to test and what to do now.
const OFKIND = {
  hape: { title: 'Water in the lungs', sub: 'HAPE', lead: 'Oxygen cannot cross a flooded lung. It usually comes on the second or third night, often after a hard day.' },
  hace: { title: 'Swelling of the brain', sub: 'HACE', lead: 'Rare, and the most dangerous. It is mountain sickness that has reached the brain. The mind and the walk go first.' },
};
export function water(el, ctx) {
  const sg = Object.values(ctx.data.signs), by = k => sg.filter(s => s.of === k);
  const test = sg.find(s => s.id === 'hace-unsteady');
  el.innerHTML = `
  ${test ? `<div class="wtest"><h3>The one test to learn</h3><p>${ctx.rich(test.test)}</p><p class="src">${ctx.cites(test.sources)}</p></div>` : ''}
  <div class="wtwo">
    ${['hape', 'hace'].map(k => `<section class="wcard w-${k}"><h3>${OFKIND[k].title} <span>${OFKIND[k].sub}</span></h3><p class="wlead">${OFKIND[k].lead}</p><ul class="wsigns">${by(k).map(sign).join('')}</ul></section>`).join('')}
  </div>
  <div class="wlook"><h3>It might not be the altitude</h3><p class="fine">The same headache and sickness have other causes, and some are urgent. If one of these fits better than the height, treat that.</p><ul class="wsigns wlooklist">${by('other').map(sign).join('')}</ul></div>`;
  function sign(s) {
    return `<li><button type="button" class="wrow" aria-expanded="false"><span class="wn">${ctx.esc(s.name)}</span></button><div class="wbody" hidden><p>${ctx.rich(s.plain)}</p>${s.test ? `<p class="wt"><b>Check:</b> ${ctx.rich(s.test)}</p>` : ''}<p class="wdo"><b>Do now:</b> ${ctx.rich(s.do_now)}</p><p class="src">${ctx.cites(s.sources)}</p></div></li>`;
  }
  el.querySelectorAll('.wrow').forEach(b => b.onclick = () => { const x = b.nextElementSibling, open = !x.hidden; x.hidden = open; b.setAttribute('aria-expanded', !open); });
}
