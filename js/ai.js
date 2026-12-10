// Datormotståndaren. Körs i en egen tråd (Web Worker) så att spelet inte fryser
// medan datorn tänker. Alfa-beta-sökning med iterativ fördjupning, slagsökning
// (quiescence) i slutet, och en enkel värdering: material + var pjäserna står.

import { franFen, lagligaDrag, gor, angra, iSchack, ARVARDE } from "./schack.js";

// Positionstabeller (från vits håll, index 0 = a8). Klassiska "simplified evaluation"-värden.
const PST = {
  P: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  N: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  B: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  R: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  Q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  K: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
      -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  KS: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30,
       -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50],
};

const MATT = 100000;

// Värdering från den som står på tur
function vardera(s) {
  let poang = 0, tunga = 0;
  for (const p of s.b) if (p !== "" && p !== "K" && p !== "k" && p !== "P" && p !== "p") tunga += ARVARDE[p.toUpperCase()];
  const slutspel = tunga <= 1600;
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (p === "") continue;
    const typ = p.toUpperCase();
    const tab = typ === "K" && slutspel ? PST.KS : PST[typ];
    if (p === typ) poang += ARVARDE[typ] + tab[i];
    else poang -= ARVARDE[typ] + tab[(7 - (i >> 3)) * 8 + (i & 7)];   // spegla för svart
  }
  return s.tur === "w" ? poang : -poang;
}

let noder = 0, slutTid = 0, avbruten = false, killers = [];

function ordning(drag, basta, ply) {
  for (const m of drag) {
    let v = 0;
    if (basta && m.f === basta.f && m.t === basta.t && m.pr === basta.pr) v = 1e6;
    else if (m.x) v = 10000 + ARVARDE[m.x.toUpperCase()] * 10 - ARVARDE[m.p.toUpperCase()] / 10;
    else if (m.pr) v = 9000;
    else if (killers[ply] && killers[ply].some((k) => k && k.f === m.f && k.t === m.t)) v = 5000;
    m.o = v;
  }
  drag.sort((a, b) => b.o - a.o);
}

function slagSok(s, alfa, beta, djup) {
  noder++;
  const sta = vardera(s);
  if (sta >= beta) return beta;
  if (sta > alfa) alfa = sta;
  if (djup > 6) return alfa;
  const drag = lagligaDrag(s, true);
  ordning(drag, null, 99);
  for (const m of drag) {
    const u = gor(s, m);
    const v = -slagSok(s, -beta, -alfa, djup + 1);
    angra(s, m, u);
    if (v >= beta) return beta;
    if (v > alfa) alfa = v;
  }
  return alfa;
}

function sok(s, djup, alfa, beta, ply, historik) {
  if ((++noder & 1023) === 0 && performance.now() > slutTid) avbruten = true;
  if (avbruten) return 0;
  if (ply > 0 && (s.halv >= 100 || historik.has(nyckel(s)))) return 0;   // remi
  const schack = iSchack(s);
  if (schack) djup++;   // förläng vid schack
  if (djup <= 0) return slagSok(s, alfa, beta, 0);
  const drag = lagligaDrag(s);
  if (drag.length === 0) return schack ? -MATT + ply : 0;
  ordning(drag, null, ply);
  for (const m of drag) {
    const u = gor(s, m);
    const v = -sok(s, djup - 1, -beta, -alfa, ply + 1, historik);
    angra(s, m, u);
    if (avbruten) return 0;
    if (v >= beta) {
      if (!m.x) { killers[ply] = [m, killers[ply] ? killers[ply][0] : null]; }
      return beta;
    }
    if (v > alfa) alfa = v;
  }
  return alfa;
}

function nyckel(s) { return s.b.join(",") + s.tur; }

// Nivåer: max djup, tid och hur mycket "slump" som läggs på (gör de lätta nivåerna mänskligare)
const NIVAER = {
  1: { djup: 1, tid: 300, slump: 220, slag: false },
  2: { djup: 2, tid: 600, slump: 60, slag: true },
  3: { djup: 3, tid: 1500, slump: 15, slag: true },
  4: { djup: 6, tid: 2500, slump: 0, slag: true },
};

function bastaDrag(fen, niva, tidigare) {
  const s = franFen(fen);
  const inst = NIVAER[niva] || NIVAER[3];
  const historik = new Set(tidigare || []);
  const rot = lagligaDrag(s);
  if (rot.length === 0) return null;
  slutTid = performance.now() + inst.tid;
  avbruten = false; noder = 0; killers = [];
  let basta = rot[0], bastaVarden = new Map();
  for (let d = 1; d <= inst.djup; d++) {
    ordning(rot, basta, 0);
    const varden = new Map();
    let alfa = -Infinity, bast = null;
    for (const m of rot) {
      const u = gor(s, m);
      let v;
      if (d === 1 && !inst.slag) v = -vardera(s) + (iSchack(s) && lagligaDrag(s).length === 0 ? MATT : 0);
      else v = -sok(s, d - 1, -MATT * 2, alfa === -Infinity ? MATT * 2 : -alfa + inst.slump * 2 + 1, 1, historik);
      angra(s, m, u);
      if (avbruten) break;
      varden.set(m, v);
      if (v > alfa) { alfa = v; bast = m; }
    }
    if (avbruten && d > 1) break;
    if (bast) { basta = bast; bastaVarden = varden; }
    if (alfa > MATT - 100) break;   // hittat matt
  }
  // Slump på lättare nivåer: välj bland dragen som är nästan lika bra
  if (inst.slump > 0 && bastaVarden.size) {
    let bast = -Infinity, val = basta;
    for (const [m, v] of bastaVarden) {
      const brus = v + (Math.random() - 0.5) * 2 * inst.slump;
      if (brus > bast) { bast = brus; val = m; }
    }
    basta = val;
  }
  return { f: basta.f, t: basta.t, pr: basta.pr, noder };
}

self.onmessage = (e) => {
  const { fen, niva, historik, id } = e.data;
  const m = bastaDrag(fen, niva, historik);
  self.postMessage({ id, drag: m });
};
