// The registered frontier question, and the honest answer: where does a spare night do the most good?
// Reads validation/frontier-results.json (frontierResults). The prediction was registered in frontier.md before the run.
export function spare(el, ctx) {
  const R = ctx.data.frontierResults;
  if (!R) { el.innerHTML = '<p class="fine">Run <code>node scripts/frontier.mjs</code> to compute this.</p>'; return; }
  const L = R.line_1, where = L.where, max = Math.max(...Object.values(where));
  const order = ['last stop before the highest bed', 'a stop in between', 'first high stop', 'first high stop and last before the top', 'below 2,500 m, on the route', 'on the way'];
  const label = { 'last stop before the highest bed': 'The last stop before the highest bed', 'a stop in between': 'A stop somewhere in the middle', 'first high stop': 'The first stop above 2,500 m', 'first high stop and last before the top': 'The first high stop (also the last, short routes)', 'below 2,500 m, on the route': 'A low stop on the route', 'on the way': 'A new bed on the way up' };
  el.innerHTML = `
  <div class="sppred"><p class="splab">Registered before the run, ${ctx.cites(['beidleman-2018'])} unseen</p>
    <p>The spare night helps most just before the largest jump in sleeping height, on at least <b>80</b> routes in 100.</p>
    <p class="spverdict">Wrong. It was before the largest jump on only <b>${L.share}</b>.</p></div>
  <figure class="spfig"><figcaption>Where one extra night actually did the most good, across ${R.routes} real routes</figcaption>
    <ul class="spbars">${order.filter(k => where[k] != null).map(k => `<li><span class="spn">${label[k]}</span><span class="spbar"><span style="width:${100 * where[k] / max}%"></span></span><span class="spv">${where[k]}</span></li>`).join('')}</ul>
  </figure>
  <div class="spsay">
    <p>The spare night belongs <b>just before your worst morning</b>, often the last stop before the highest bed (57 of ${R.routes} routes), not the stop before the biggest climb. And if you fly or drive straight to a high bed, a night on the way at 1,500 to 2,500 m beats a second night up top, but only when that first high bed is itself the worst morning. A wrong guess is cheap: following our failed rule costs about ${L.rules_of_thumb_after_the_look?.before_the_largest_jump?.average_loss ?? 1} person in 100 against the best place.</p>
    <p>And do not expect much. The middle gain is ${ctx.rich('[[n:spare-night-gain]]')}, far smaller than how little we know about the illness rate itself. A gain a tour company would notice and a group of friends never would.</p>
  </div>
  <details class="spdeep"><summary>How we checked, and why not to lean on it</summary>
    <p>The curve was fitted to 60 groups of people and never to a staging trial. Against five staging comparisons it had never seen, it got the order of heights right but was two to four times too timid about how much a stop helps. An alternate curve that never forgets old nights, and the US Army's own equation, chose a different best place; none came near 80 in 100.</p>
    <p>Routes are not independent: 59 of ${R.routes} are in Nepal or on Kilimanjaro. Give each region one vote and line one still gets ${L.each_region_once}. Heights are planned, not walked, and nobody on the list was asked how they felt. The full working is in <code>frontier.md</code>.</p>
    <p>What would settle it: a trial that draws lots for the stop, needing ${ctx.rich('[[n:spare-night-trial-size]]')} in each group. That is why nobody has done it.</p>
  </details>`;
}
