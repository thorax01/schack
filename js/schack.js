// Schackreglerna: brädet, draggenerering, drag och ångra, schack, matt, patt och remi.
// Används både av spelet och av datormotståndaren (ai.js).
//
// Brädet är en lista med 64 rutor i FEN-ordning: index 0 = a8, 7 = h8, 56 = a1, 63 = h1.
// Rad i listan: r = i >> 3 (0 = rad 8), linje: f = i & 7 (0 = a-linjen).
// Pjäser är bokstäver som i FEN: versaler vita (PNBRQK), gemener svarta, "" = tom.

export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const ROCK = { K: 1, Q: 2, k: 4, q: 8 };

export const arVit = (p) => p !== "" && p === p.toUpperCase();
export const farg = (p) => (p === "" ? "" : arVit(p) ? "w" : "b");
export const rutNamn = (i) => "abcdefgh"[i & 7] + (8 - (i >> 3));
export const rutIndex = (n) => (8 - Number(n[1])) * 8 + "abcdefgh".indexOf(n[0]);

export function franFen(fen) {
  const [plac, tur, rock, ep, halv, hel] = fen.trim().split(/\s+/);
  const b = [];
  for (const c of plac) {
    if (c === "/") continue;
    if (/\d/.test(c)) for (let i = 0; i < +c; i++) b.push("");
    else b.push(c);
  }
  const s = { b, tur, rock: 0, ep: ep && ep !== "-" ? rutIndex(ep) : -1, halv: +(halv || 0), hel: +(hel || 1), kung: { w: -1, b: -1 } };
  for (const c of rock || "") if (ROCK[c]) s.rock |= ROCK[c];
  s.kung.w = b.indexOf("K"); s.kung.b = b.indexOf("k");
  return s;
}

export function tillFen(s, utanRaknare = false) {
  let ut = "";
  for (let r = 0; r < 8; r++) {
    let tom = 0;
    for (let f = 0; f < 8; f++) {
      const p = s.b[r * 8 + f];
      if (p === "") tom++;
      else { if (tom) ut += tom; tom = 0; ut += p; }
    }
    if (tom) ut += tom;
    if (r < 7) ut += "/";
  }
  let rk = "";
  for (const c of "KQkq") if (s.rock & ROCK[c]) rk += c;
  ut += " " + s.tur + " " + (rk || "-") + " " + (s.ep >= 0 ? rutNamn(s.ep) : "-");
  if (!utanRaknare) ut += " " + s.halv + " " + s.hel;
  return ut;
}

export const kopiera = (s) => ({ ...s, b: s.b.slice(), kung: { ...s.kung } });

const SPRINGARE = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KUNG = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const RAKT = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Är rutan i angripen av färgen av ("w"/"b")?
export function angripen(s, i, av) {
  const b = s.b, f = i & 7, r = i >> 3;
  const vit = av === "w";
  // Bönder: en vit bonde slår uppåt (mot lägre r)
  const pr = vit ? r + 1 : r - 1, bonde = vit ? "P" : "p";
  if (pr >= 0 && pr < 8) {
    if (f > 0 && b[pr * 8 + f - 1] === bonde) return true;
    if (f < 7 && b[pr * 8 + f + 1] === bonde) return true;
  }
  const sp = vit ? "N" : "n", ku = vit ? "K" : "k";
  for (const [df, dr] of SPRINGARE) {
    const nf = f + df, nr = r + dr;
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && b[nr * 8 + nf] === sp) return true;
  }
  for (const [df, dr] of KUNG) {
    const nf = f + df, nr = r + dr;
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && b[nr * 8 + nf] === ku) return true;
  }
  const lop = vit ? "B" : "b", torn = vit ? "R" : "r", dam = vit ? "Q" : "q";
  for (const [df, dr] of DIAG) {
    let nf = f + df, nr = r + dr;
    while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
      const p = b[nr * 8 + nf];
      if (p !== "") { if (p === lop || p === dam) return true; break; }
      nf += df; nr += dr;
    }
  }
  for (const [df, dr] of RAKT) {
    let nf = f + df, nr = r + dr;
    while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
      const p = b[nr * 8 + nf];
      if (p !== "") { if (p === torn || p === dam) return true; break; }
      nf += df; nr += dr;
    }
  }
  return false;
}

export const iSchack = (s, tur = s.tur) => angripen(s, s.kung[tur], tur === "w" ? "b" : "w");

// Alla drag utan hänsyn till om den egna kungen hamnar i schack.
// Ett drag: { f: från, t: till, p: pjäs, x: slagen pjäs, pr: förvandling, k: "ep" | "OO" | "OOO" | "2" }
export function pseudoDrag(s, baraSlag = false) {
  const ut = [], b = s.b, vit = s.tur === "w";
  const egen = vit ? (p) => p !== "" && p === p.toUpperCase() : (p) => p !== "" && p === p.toLowerCase();
  const fiende = vit ? (p) => p !== "" && p === p.toLowerCase() : (p) => p !== "" && p === p.toUpperCase();
  const lagg = (f, t, p, x, k) => ut.push({ f, t, p, x, pr: "", k: k || "" });
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!egen(p)) continue;
    const f = i & 7, r = i >> 3, typ = p.toUpperCase();
    if (typ === "P") {
      const dr = vit ? -1 : 1, nr = r + dr, sist = vit ? 0 : 7, start = vit ? 6 : 1;
      const befordra = (fr, t, x) => {
        for (const q of "QRBN") ut.push({ f: fr, t, p, x, pr: vit ? q : q.toLowerCase(), k: "" });
      };
      if (nr >= 0 && nr < 8) {
        const t = nr * 8 + f;
        if (b[t] === "" && !baraSlag) {
          if (nr === sist) befordra(i, t, "");
          else {
            lagg(i, t, p, "");
            const t2 = (r + 2 * dr) * 8 + f;
            if (r === start && b[t2] === "") lagg(i, t2, p, "", "2");
          }
        } else if (b[t] === "" && baraSlag && nr === sist) befordra(i, t, "");
        for (const df of [-1, 1]) {
          const nf = f + df;
          if (nf < 0 || nf > 7) continue;
          const t = nr * 8 + nf;
          if (fiende(b[t])) { if (nr === sist) befordra(i, t, b[t]); else lagg(i, t, p, b[t]); }
          else if (t === s.ep) lagg(i, t, p, vit ? "p" : "P", "ep");
        }
      }
    } else if (typ === "N" || typ === "K") {
      for (const [df, dr] of typ === "N" ? SPRINGARE : KUNG) {
        const nf = f + df, nr = r + dr;
        if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
        const t = nr * 8 + nf;
        if (egen(b[t])) continue;
        if (baraSlag && b[t] === "") continue;
        lagg(i, t, p, b[t]);
      }
      if (typ === "K" && !baraSlag) {
        const mot = vit ? "b" : "w", hem = vit ? 60 : 4;
        if (i === hem && !angripen(s, i, mot)) {
          if ((s.rock & (vit ? 1 : 4)) && b[i + 1] === "" && b[i + 2] === "" && b[i + 3] === (vit ? "R" : "r")
              && !angripen(s, i + 1, mot) && !angripen(s, i + 2, mot)) lagg(i, i + 2, p, "", "OO");
          if ((s.rock & (vit ? 2 : 8)) && b[i - 1] === "" && b[i - 2] === "" && b[i - 3] === "" && b[i - 4] === (vit ? "R" : "r")
              && !angripen(s, i - 1, mot) && !angripen(s, i - 2, mot)) lagg(i, i - 2, p, "", "OOO");
        }
      }
    } else {
      const riktningar = typ === "B" ? DIAG : typ === "R" ? RAKT : DIAG.concat(RAKT);
      for (const [df, dr] of riktningar) {
        let nf = f + df, nr = r + dr;
        while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
          const t = nr * 8 + nf, q = b[t];
          if (q === "") { if (!baraSlag) lagg(i, t, p, ""); }
          else { if (fiende(q)) lagg(i, t, p, q); break; }
          nf += df; nr += dr;
        }
      }
    }
  }
  return ut;
}

// Gör ett drag på s (ändrar s). Returnerar det som behövs för att ångra.
export function gor(s, m) {
  const u = { rock: s.rock, ep: s.ep, halv: s.halv };
  const b = s.b, vit = s.tur === "w";
  b[m.f] = "";
  b[m.t] = m.pr || m.p;
  if (m.k === "ep") b[m.t + (vit ? 8 : -8)] = "";
  else if (m.k === "OO") { b[m.t - 1] = b[m.t + 1]; b[m.t + 1] = ""; }
  else if (m.k === "OOO") { b[m.t + 1] = b[m.t - 2]; b[m.t - 2] = ""; }
  if (m.p === "K" || m.p === "k") { s.kung[s.tur] = m.t; s.rock &= vit ? ~3 : ~12; }
  // Rockadrätt försvinner när ett torn flyttas eller slås
  for (const ruta of [m.f, m.t]) {
    if (ruta === 63) s.rock &= ~1; else if (ruta === 56) s.rock &= ~2;
    else if (ruta === 7) s.rock &= ~4; else if (ruta === 0) s.rock &= ~8;
  }
  s.ep = m.k === "2" ? (m.f + m.t) >> 1 : -1;
  s.halv = m.p === "P" || m.p === "p" || m.x ? 0 : s.halv + 1;
  if (!vit) s.hel++;
  s.tur = vit ? "b" : "w";
  return u;
}

export function angra(s, m, u) {
  const b = s.b;
  s.tur = s.tur === "w" ? "b" : "w";
  const vit = s.tur === "w";
  if (!vit) s.hel--;
  b[m.f] = m.p;
  b[m.t] = m.k === "ep" ? "" : m.x;
  if (m.k === "ep") b[m.t + (vit ? 8 : -8)] = m.x;
  else if (m.k === "OO") { b[m.t + 1] = b[m.t - 1]; b[m.t - 1] = ""; }
  else if (m.k === "OOO") { b[m.t - 2] = b[m.t + 1]; b[m.t + 1] = ""; }
  if (m.p === "K" || m.p === "k") s.kung[s.tur] = m.f;
  s.rock = u.rock; s.ep = u.ep; s.halv = u.halv;
}

export function lagligaDrag(s, baraSlag = false) {
  const ut = [];
  const tur = s.tur;
  for (const m of pseudoDrag(s, baraSlag)) {
    const u = gor(s, m);
    if (!iSchack(s, tur)) ut.push(m);
    angra(s, m, u);
  }
  return ut;
}

// För lite material för att kunna göra matt
export function forLiteMaterial(s) {
  const rest = s.b.filter((p) => p !== "" && p !== "K" && p !== "k");
  if (rest.length === 0) return true;
  if (rest.length === 1 && /[NBnb]/.test(rest[0])) return true;
  if (rest.every((p) => p === "B" || p === "b")) {
    // bara löpare: remi om alla står på samma färg
    const farger = new Set();
    s.b.forEach((p, i) => { if (p === "B" || p === "b") farger.add(((i >> 3) + (i & 7)) & 1); });
    return farger.size === 1;
  }
  return false;
}

// Dragets namn i vanlig schacknotation (SAN), t.ex. Sf3, exd5, O-O, e8=D+.
// Svenska pjäsbokstäver: K kung, D dam, T torn, L löpare, S springare.
const SV = { K: "K", Q: "D", R: "T", B: "L", N: "S" };
export function dragNamn(s, m, lagliga) {
  let ut;
  const typ = m.p.toUpperCase();
  if (m.k === "OO") ut = "O-O";
  else if (m.k === "OOO") ut = "O-O-O";
  else {
    ut = "";
    if (typ !== "P") {
      ut = SV[typ];
      const andra = (lagliga || lagligaDrag(s)).filter((d) => d.p === m.p && d.t === m.t && d.f !== m.f);
      if (andra.length) {
        const sammaLinje = andra.some((d) => (d.f & 7) === (m.f & 7));
        const sammaRad = andra.some((d) => (d.f >> 3) === (m.f >> 3));
        if (!sammaLinje) ut += rutNamn(m.f)[0];
        else if (!sammaRad) ut += rutNamn(m.f)[1];
        else ut += rutNamn(m.f);
      }
    } else if (m.x) ut = rutNamn(m.f)[0];
    if (m.x) ut += "x";
    ut += rutNamn(m.t);
    if (m.pr) ut += "=" + SV[m.pr.toUpperCase()];
  }
  const u = gor(s, m);
  if (iSchack(s)) ut += lagligaDrag(s).length ? "+" : "#";
  angra(s, m, u);
  return ut;
}

export const ARVARDE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
