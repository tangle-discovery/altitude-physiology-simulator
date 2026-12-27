// Small shared helpers for the honest little plots. No library.
export const fit = (a, b, pa, pb) => v => pa + (v - a) / (b - a) * (pb - pa);
export function axis(g, { x, y, pad, w, h, ink, xlabel, ylabel, ticks }) {
  g.strokeStyle = ink; g.globalAlpha = .5; g.lineWidth = 1;
  g.beginPath(); g.moveTo(pad.l, pad.t); g.lineTo(pad.l, h - pad.b); g.lineTo(w - pad.r, h - pad.b); g.stroke();
  g.globalAlpha = .8; g.fillStyle = ink; g.font = '13px Sign, sans-serif';
  for (const t of ticks) {
    g.globalAlpha = .12; g.beginPath(); g.moveTo(pad.l, y(t)); g.lineTo(w - pad.r, y(t)); g.stroke();
    g.globalAlpha = .7; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(t, pad.l - 6, y(t));
    g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(t, x(t), h - pad.b + 6);
  }
  g.globalAlpha = .9; g.textAlign = 'center'; g.textBaseline = 'bottom';
  g.fillText(xlabel, (pad.l + w - pad.r) / 2, h - 2);
  g.save(); g.translate(11, (pad.t + h - pad.b) / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'top'; g.fillText(ylabel, 0, 0); g.restore();
  g.globalAlpha = 1;
}
