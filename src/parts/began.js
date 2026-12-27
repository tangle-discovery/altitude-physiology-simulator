// How the illness is scored. There is no blood test; the number is built from four answers a person gives.
// The visitor can move the four sliders and watch the cut-off cross. This is the questionnaire, not a verdict on anyone.
const Q = [
  ['Headache', ['none', 'mild', 'moderate', 'bad, as bad as any I have had']],
  ['Stomach, appetite', ['fine', 'poor appetite or a little sick', 'quite sick', 'vomiting, badly sick']],
  ['Tiredness, weakness', ['none', 'a little', 'a lot', 'cannot do anything']],
  ['Dizzy, lightheaded', ['none', 'a little', 'a lot', 'cannot stand']],
];
export function began(el, ctx) {
  el.innerHTML = `<form class="lls" aria-label="The Lake Louise questions. Moving these does not diagnose you.">
    ${Q.map(([lab, opts], i) => `<div class="llsq"><label for="q${i}">${lab}</label><input type="range" id="q${i}" min="0" max="3" value="0" step="1" aria-valuetext="${opts[0]}"><output id="o${i}">${opts[0]}</output></div>`).join('')}
    </form>
    <p class="llsout" id="llsout" aria-live="polite"></p>
    <div class="llsnote"></div>`;
  const out = el.querySelector('#llsout');
  const draw = () => {
    const vals = Q.map((_, i) => +el.querySelector('#q' + i).value);
    Q.forEach(([, opts], i) => { const o = el.querySelector('#o' + i), r = el.querySelector('#q' + i); o.textContent = opts[vals[i]]; r.setAttribute('aria-valuetext', opts[vals[i]]); });
    const total = vals.reduce((a, b) => a + b, 0), head = vals[0] >= 1, ill = head && total >= 3;
    out.innerHTML = `This adds to <b>${total}</b> out of 12. The 2018 rule counts it as mountain sickness when the total is 3 or more <em>and</em> there is a headache. ` +
      (ill ? `This crosses the line. It is still only four answers on one morning, not an illness found in the body.` : head ? `Below the line, for now. A headache alone is common up here.` : `No headache, so the score does not count as mountain sickness, whatever else is ticked.`);
    out.className = 'llsout ' + (ill ? 'over' : '');
  };
  el.querySelectorAll('input').forEach(r => r.oninput = draw); draw();
  el.querySelector('.llsnote').innerHTML = `
    <h3>What the number misses</h3>
    <p>${ctx.rich('The four answers do travel together, but bad sleep barely belongs with them, [[p:macinnis-2013b|the weakest of the five]]. That is why the 2018 score [[p:roach-2018|dropped the sleep question]]: thin air ruins sleep whether or not you are ill.')}</p>
    <p>${ctx.rich('The same people, asked three ways on the same morning, give three different counts: [[p:cameron-2026|45 scored 3 or more, 29 scored 5 or more, 19 were ill by another questionnaire]]. The rate you read depends on which ruler was used.')}</p>
    <p>A person often cannot see their own worst sign. A foggy or unsteady mind is the thing a tent partner notices first. And a single bad night can push the total to 3 with no illness at all.</p>
`;
}
