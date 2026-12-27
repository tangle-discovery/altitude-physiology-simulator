// The visitor's trip and the few choices that everything on the page follows. Nothing here leaves the page.
export function makeStore(first) {
  let s = { ...first }; const fns = new Set(); let queued = false, why = {};
  return {
    get: () => s,
    set(patch, how = {}) { s = { ...s, ...patch }; Object.assign(why, how, Object.fromEntries(Object.keys(patch).map(k => [k, true]))); if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; const w = why; why = {}; fns.forEach(f => f(s, w)); }); } },
    on(f) { fns.add(f); f(s, { first: true }); return () => fns.delete(f); },
  };
}
export const FT = 3.28084;
export const height = (m, feet) => feet ? (Math.round(m * FT / 50) * 50).toLocaleString('en-US') + ' ft' : (Math.round(m / 10) * 10).toLocaleString('en-US') + ' m';
