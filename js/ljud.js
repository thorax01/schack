// Små ljud som skapas direkt i webbläsaren (Web Audio), inga ljudfiler behövs.

let ctx = null, huvud = null, brus = null, pa = true;

export function startaLjud() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  huvud = ctx.createGain();
  huvud.gain.value = pa ? 0.6 : 0;
  huvud.connect(ctx.destination);
  brus = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
  const d = brus.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function ljudPa(v) { pa = v; if (huvud) huvud.gain.setTargetAtTime(pa ? 0.6 : 0, ctx.currentTime, 0.05); }

function ton(frek, start, langd, typ = "sine", volym = 0.2) {
  if (!ctx || !pa) return;
  const t = ctx.currentTime + start, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = typ; o.frequency.value = frek;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volym, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + langd);
  o.connect(g).connect(huvud); o.start(t); o.stop(t + langd + 0.05);
}

// Trä mot trä: kort filtrerat brus och en låg ton
function knack(frek, volym, start = 0) {
  if (!ctx || !pa) return;
  const t = ctx.currentTime + start;
  const k = ctx.createBufferSource(); k.buffer = brus;
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = frek; f.Q.value = 6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(volym, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  k.connect(f).connect(g).connect(huvud); k.start(t); k.stop(t + 0.15);
  ton(frek / 6, start, 0.09, "sine", volym * 0.5);
}

export const dragLjud = () => knack(1100, 0.7);
export const slagLjud = () => { knack(700, 0.9); knack(1300, 0.5, 0.05); };
export const valLjud = () => knack(2200, 0.15);
export const schackLjud = () => { ton(880, 0, 0.25, "triangle", 0.12); ton(1320, 0.08, 0.3, "triangle", 0.1); };
export const vinstLjud = () => [0, 4, 7, 12].forEach((n, i) => ton(523 * Math.pow(2, n / 12), i * 0.12, 0.5, "triangle", 0.15));
export const forlustLjud = () => [7, 3, 0].forEach((n, i) => ton(392 * Math.pow(2, n / 12), i * 0.18, 0.5, "sine", 0.15));
