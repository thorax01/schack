// Schack – huvudfilen: 3D-brädet, pjäserna, att välja och flytta, datorn, sparade partier och menyerna.

import * as THREE from "three";
import { START, franFen, tillFen, lagligaDrag, gor, iSchack, angripen, dragNamn, forLiteMaterial, rutNamn, farg, ARVARDE } from "./schack.js";
import { pjasGeometri } from "./pjaser.js";
import * as ljud from "./ljud.js";

const $ = (id) => document.getElementById(id);

// ---------- Inställningar ----------
const INST_NYCKEL = "schack-installningar", PARTI_NYCKEL = "schack-parti";
const inst = Object.assign({ vy: "3d", hjalp: "pa", ljud: "pa", grafik: "snygg", farg: "w", niva: "2" },
  JSON.parse(localStorage.getItem(INST_NYCKEL) || "{}"));
const sparaInst = () => localStorage.setItem(INST_NYCKEL, JSON.stringify(inst));
const snabb = inst.grafik === "snabb";
ljud.ljudPa(inst.ljud === "pa");

// ---------- Renderare, scen och ljus ----------
const duk = $("duk");
const renderare = new THREE.WebGLRenderer({ canvas: duk, antialias: true });
renderare.setPixelRatio(Math.min(devicePixelRatio, snabb ? 1.25 : 2));
renderare.shadowMap.enabled = true;
renderare.shadowMap.type = snabb ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderare.toneMapping = THREE.ACESFilmicToneMapping;
renderare.toneMappingExposure = 1.0;

const scen = new THREE.Scene();
scen.background = new THREE.Color(0x17100b);
const bordMat = new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.8 });

// Ljus bakgrund när datorn spelar svart, så att de svarta pjäserna syns tydligt mot den.
function satsBakgrund(ljus) {
  scen.background.set(ljus ? 0xe4d6c0 : 0x17100b);
  bordMat.color.set(ljus ? 0xd6c3a4 : 0x2a1c12);
  document.body.style.background = ljus ? "#e4d6c0" : "#17100b";
}
{
  // Mjukt miljöljus (för glansen i pjäserna): ett rum med några ljuspaneler
  const pmrem = new THREE.PMREMGenerator(renderare);
  const rum = new THREE.Scene();
  rum.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x2a2018, side: THREE.BackSide })));
  const panel = (x, y, z, w, h, f, st) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(f).multiplyScalar(st), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); rum.add(m);
  };
  panel(0, 14, 0, 10, 10, 0xfff4e6, 2.2);
  panel(-14, 5, 4, 6, 6, 0xffd8a8, 1.2);
  panel(12, 6, -6, 6, 6, 0xbcd4ff, 0.9);
  scen.environment = pmrem.fromScene(rum, 0.03).texture;
  scen.environmentIntensity = 0.7;
}
scen.add(new THREE.HemisphereLight(0xfff0dd, 0x3a2a1c, 0.7));
const sol = new THREE.DirectionalLight(0xfff1dc, 2.4);
sol.position.set(-4, 12, 6);
// Motljus bakifrån som ritar ut konturerna på pjäserna
const motljus = new THREE.DirectionalLight(0xfff0e0, 1.3);
motljus.position.set(3, 7, -9);
scen.add(motljus);
sol.castShadow = true;
sol.shadow.mapSize.set(snabb ? 1024 : 2048, snabb ? 1024 : 2048);
Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 2, far: 30 });
sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.02;
scen.add(sol);

// ---------- Brädet ----------
const RAM = 0.6, SIDA = 8 + RAM * 2;
const ruta3d = (i) => new THREE.Vector3((i & 7) - 3.5, 0, (i >> 3) - 3.5);

function ritaBrad() {
  const N = 1024, px = N / SIDA;
  const c = document.createElement("canvas"); c.width = c.height = N;
  const g = c.getContext("2d");
  // Ram i mörkt trä
  g.fillStyle = "#3b2414"; g.fillRect(0, 0, N, N);
  const trad = (x, y, w, h, bas, ljus, vinkel) => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = bas; g.fillRect(x, y, w, h);
    g.strokeStyle = ljus; g.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 0.12 + Math.random() * 0.12;
      g.beginPath();
      const o = Math.random() * (vinkel ? w : h);
      for (let t = 0; t <= 1.001; t += 0.1) {
        const a = (vinkel ? y + t * h : x + t * w), b = o + Math.sin(t * 6 + i) * 3;
        if (vinkel) g.lineTo(x + b, a); else g.lineTo(a, y + b);
      }
      g.stroke();
    }
    g.restore(); g.globalAlpha = 1;
  };
  trad(0, 0, N, N, "#3b2414", "#5c3a20", false);
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const ljus = (r + f) % 2 === 0;
    trad(RAM * px + f * px, RAM * px + r * px, px, px, ljus ? "#e8cfa6" : "#9a6a41", ljus ? "#c9a879" : "#6e4526", (r * 3 + f) % 2 === 0);
  }
  g.strokeStyle = "rgba(0,0,0,0.5)"; g.lineWidth = 3;
  g.strokeRect(RAM * px, RAM * px, 8 * px, 8 * px);
  // Koordinater, åt båda hållen så att de går att läsa från båda sidor
  g.fillStyle = "#e9cfa4"; g.font = `600 ${px * 0.3}px Georgia, serif`; g.textAlign = "center"; g.textBaseline = "middle";
  for (let i = 0; i < 8; i++) {
    const m = RAM * px + (i + 0.5) * px;
    g.fillText("abcdefgh"[i], m, N - RAM * px / 2);
    g.fillText(String(8 - i), RAM * px / 2, m);
    g.save(); g.translate(m, RAM * px / 2); g.rotate(Math.PI); g.fillText("abcdefgh"[i], 0, 0); g.restore();
    g.save(); g.translate(N - RAM * px / 2, m); g.rotate(Math.PI); g.fillText(String(8 - i), 0, 0); g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
{
  const ytMat = new THREE.MeshPhysicalMaterial({ map: ritaBrad(), roughness: 0.45, clearcoat: snabb ? 0 : 0.5, clearcoatRoughness: 0.25 });
  const sidMat = new THREE.MeshStandardMaterial({ color: 0x2e1b0f, roughness: 0.5 });
  const brad = new THREE.Mesh(new THREE.BoxGeometry(SIDA, 0.4, SIDA), [sidMat, sidMat, ytMat, sidMat, sidMat, sidMat]);
  brad.position.y = -0.2;
  brad.receiveShadow = true; brad.castShadow = true;
  scen.add(brad);
  const bord = new THREE.Mesh(new THREE.CircleGeometry(30, 64), bordMat);
  bord.rotation.x = -Math.PI / 2; bord.position.y = -0.4;
  bord.receiveShadow = true;
  scen.add(bord);
}

// Markeringar: färgade rutor, prickar för drag och ringar för slag
const rutMarker = [];
for (let i = 0; i < 64; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.copy(ruta3d(i)).setY(0.004);
  m.renderOrder = 1;
  scen.add(m); rutMarker.push(m);
}
const prickGeo = new THREE.CircleGeometry(0.17, 24), ringGeo = new THREE.RingGeometry(0.37, 0.46, 40);
prickGeo.rotateX(-Math.PI / 2); ringGeo.rotateX(-Math.PI / 2);
const markMat = new THREE.MeshBasicMaterial({ color: 0x2f7a3a, transparent: true, opacity: 0.75, depthWrite: false });
const markorer = [];
function visaMarkorer(drag) {
  markorer.forEach((m) => scen.remove(m));
  markorer.length = 0;
  if (inst.hjalp !== "pa") return;
  const sett = new Set();
  for (const d of drag) {
    if (sett.has(d.t)) continue;
    sett.add(d.t);
    const rockad = d.k === "OO" || d.k === "OOO";
    const m = new THREE.Mesh(d.x || rockad ? ringGeo : prickGeo, rockad ? rockadMat : markMat);
    m.position.copy(ruta3d(d.t)).setY(0.008);
    m.renderOrder = 2;
    scen.add(m); markorer.push(m);
    if (rockad) {
      // markera även tornet, som också går att trycka på
      const torn = d.k === "OO" ? d.t + 1 : d.t - 2;
      const r = new THREE.Mesh(ringGeo, rockadMat);
      r.position.copy(ruta3d(torn)).setY(0.008);
      r.renderOrder = 2;
      scen.add(r); markorer.push(r);
    }
  }
}
const rockadMat = new THREE.MeshBasicMaterial({ color: 0xf2c230, transparent: true, opacity: 0.9, depthWrite: false });

// Statusrad när kungen är vald: berätta om rockad går eller varför inte
function rockadText() {
  const kan = valdaDrag.filter((d) => d.k === "OO" || d.k === "OOO");
  if (kan.length) return "Rockad: tryck på tornet med gul ring";
  if (s.kung[parti.spelare] !== (parti.spelare === "w" ? 60 : 4) || !(s.rock & (parti.spelare === "w" ? 3 : 12))) return "Ingen rockad – kungen har redan flyttat";
  const skal = [rockadHinder("OO"), rockadHinder("OOO")].filter(Boolean);
  return skal.length ? "Ingen rockad – " + skal[0] : "Kungen vald";
}

// Varför går det inte att rockera åt ena hållet? Returnerar en förklaring, eller null om det går.
function rockadHinder(sida) {
  const vit = parti.spelare === "w", hem = vit ? 60 : 4, mot = vit ? "b" : "w";
  const kort = sida === "OO";
  const tornRuta = kort ? hem + 3 : hem - 4;
  const ratt = kort ? (vit ? 1 : 4) : (vit ? 2 : 8);
  if (s.kung[parti.spelare] !== hem || !(s.rock & 3 * (vit ? 1 : 4))) return "kungen har redan flyttat";
  if (!(s.rock & ratt) || s.b[tornRuta] !== (vit ? "R" : "r")) return "tornet har flyttat";
  const mellan = kort ? [hem + 1, hem + 2] : [hem - 1, hem - 2, hem - 3];
  if (mellan.some((r) => s.b[r])) return "pjäser står i vägen";
  if (iSchack(s)) return "du står i schack";
  const passerar = kort ? [hem + 1, hem + 2] : [hem - 1, hem - 2];
  if (passerar.some((r) => angripen(s, r, mot))) return "kungen skulle gå över en hotad ruta";
  return null;
}

// ---------- Pjäser ----------
const pjasMat = {
  w: new THREE.MeshPhysicalMaterial({ color: 0xf2e6d2, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0.3 }),
  // svarta pjäser: lite ljusare ton och en mjuk ljuskant (sheen) så att formen syns även på mörka rutor
  b: new THREE.MeshPhysicalMaterial({ color: 0x382a22, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15, sheen: 1, sheenColor: 0x9a8270, sheenRoughness: 0.45 }),
};
const valdMat = {
  w: pjasMat.w.clone(), b: pjasMat.b.clone(),
};
valdMat.w.emissive = new THREE.Color(0x4a8a3a); valdMat.w.emissiveIntensity = 0.5;
valdMat.b.emissive = new THREE.Color(0x3c8a3a); valdMat.b.emissiveIntensity = 0.6;

const pjasGrupp = new THREE.Group();
scen.add(pjasGrupp);
let pjasMesh = new Array(64).fill(null);

function nyPjas(p, i) {
  const typ = p.toUpperCase(), f = farg(p);
  const m = new THREE.Mesh(pjasGeometri(typ), pjasMat[f]);
  m.castShadow = true; m.receiveShadow = true;
  m.position.copy(ruta3d(i));
  if (typ === "N") m.rotation.y = f === "w" ? -0.6 : Math.PI - 0.6;
  m.userData = { ruta: i, p };
  pjasGrupp.add(m);
  return m;
}

function byggPjaser() {
  pjasGrupp.clear();
  pjasMesh = new Array(64).fill(null);
  tweens.length = 0;
  s.b.forEach((p, i) => { if (p) pjasMesh[i] = nyPjas(p, i); });
}

// Enkla animationer
const tweens = [];
function flytta(mesh, till, hopp = 0.15, tid = 0.32, klar) {
  tweens.push({ mesh, fran: mesh.position.clone(), till: till.clone(), hopp, tid, t: 0, klar });
}
function forsvinn(mesh) { tweens.push({ mesh, forsvinn: true, tid: 0.3, t: 0 }); }
function uppdateraTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const w = tweens[i];
    w.t = Math.min(1, w.t + dt / w.tid);
    const e = w.t < 0.5 ? 2 * w.t * w.t : 1 - Math.pow(-2 * w.t + 2, 2) / 2;
    if (w.forsvinn) {
      const s = 1 - e;
      w.mesh.scale.set(s, s, s);
      w.mesh.position.y = -0.3 * e;
    } else {
      w.mesh.position.lerpVectors(w.fran, w.till, e);
      w.mesh.position.y = Math.sin(Math.PI * w.t) * w.hopp;
    }
    if (w.t >= 1) {
      tweens.splice(i, 1);
      if (w.forsvinn) pjasGrupp.remove(w.mesh);
      if (w.klar) w.klar();
    }
  }
}

// ---------- Kamera ----------
const kamera = new THREE.PerspectiveCamera(38, 1, 0.5, 100);
const VY = { "3d": 48, brant: 64, ovan: 89 };
const kam = { mal: new THREE.Vector3(), pos: new THREE.Vector3(), malNu: new THREE.Vector3(), posNu: new THREE.Vector3(), forsta: true };

function anpassaKamera() {
  const w = innerWidth, h = innerHeight;
  renderare.setSize(w, h, false);
  kamera.aspect = w / h;
  kamera.updateProjectionMatrix();
  const hudPx = lage === "meny" ? 20 : 96, nederPx = lage === "meny" ? 20 : 46;
  const topp = 1 - (2 * hudPx) / h, botten = -1 + (2 * nederPx) / h;
  const halv = SIDA / 2;
  const punkter = [];
  for (const x of [-4.3, 4.3]) for (const z of [-halv, halv]) { punkter.push(new THREE.Vector3(x, 0, z)); punkter.push(new THREE.Vector3(x * 0.85, 1.25, z * 0.85)); }
  const vinkel = (VY[inst.vy] || 48) * Math.PI / 180;
  const sida = parti && parti.spelare === "b" ? -1 : 1;
  const riktning = new THREE.Vector3(0, Math.sin(vinkel), Math.cos(vinkel) * sida);
  if (inst.vy === "ovan") riktning.set(0, 1, 0.02 * sida).normalize();
  let malZ = 0;
  const v = new THREE.Vector3(), mal = new THREE.Vector3();
  const matt = (d) => {
    mal.set(0, 0, malZ);
    kamera.position.copy(mal).addScaledVector(riktning, d);
    kamera.up.set(0, 1, 0);
    kamera.lookAt(mal);
    kamera.updateMatrixWorld(true);
    let x = 0, y0 = 9, y1 = -9;
    for (const p of punkter) { v.copy(p).project(kamera); x = Math.max(x, Math.abs(v.x)); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    return { x, y0, y1 };
  };
  let d = 20;
  for (let iter = 0; iter < 6; iter++) {
    let lo = 3, hi = 80;
    for (let i = 0; i < 30; i++) {
      d = (lo + hi) / 2;
      const r = matt(d);
      if (r.x <= 0.99 && r.y1 - r.y0 <= topp - botten) hi = d; else lo = d;
    }
    d = hi;
    const r = matt(d);
    malZ -= ((r.y0 + r.y1) / 2 - (topp + botten) / 2) * 4 * sida;
  }
  matt(d);
  kam.mal.copy(mal);
  kam.pos.copy(kamera.position);
  if (kam.forsta) { kam.malNu.copy(kam.mal); kam.posNu.copy(kam.pos); kam.forsta = false; }
}
function uppdateraKamera(dt, tid) {
  const k = 1 - Math.exp(-dt * 4);
  kam.posNu.lerp(kam.pos, k); kam.malNu.lerp(kam.mal, k);
  kamera.position.copy(kam.posNu);
  if (lage === "meny") {
    // långsam rundtur runt brädet i menyn
    const a = tid * 0.12, r = Math.hypot(kam.posNu.x, kam.posNu.z);
    kamera.position.x = Math.sin(a) * r; kamera.position.z = Math.cos(a) * r;
  }
  kamera.lookAt(kam.malNu);
}
addEventListener("resize", anpassaKamera);

// ---------- Partiet ----------
let lage = "meny";       // meny | spel | paus | slut
let parti = null;        // { fens, san, spelare, niva, slut, sista }
let s = franFen(START);
let vald = -1, valdaDrag = [], tipsDrag = null, vantarBefordran = null;

function sparaParti() { if (parti) localStorage.setItem(PARTI_NYCKEL, JSON.stringify(parti)); }
function hamtaParti() { try { return JSON.parse(localStorage.getItem(PARTI_NYCKEL) || "null"); } catch (e) { return null; } }

function nyttParti() {
  const f = inst.farg === "slump" ? (Math.random() < 0.5 ? "w" : "b") : inst.farg;
  parti = { fens: [START], san: [], spelare: f, niva: +inst.niva, slut: null, sista: null, start: Date.now() };
  startaParti();
}

function startaParti() {
  satsBakgrund(parti.spelare === "w");
  motljus.position.set(3, 7, parti.spelare === "w" ? -9 : 9);
  s = franFen(parti.fens[parti.fens.length - 1]);
  vald = -1; valdaDrag = []; tipsDrag = null;
  byggPjaser();
  lage = "spel";
  visaPanel(null);
  anpassaKamera();
  sparaParti();
  uppdateraVisning();
  if (parti.slut) { lage = "slut"; visaSlut(); return; }
  if (s.tur !== parti.spelare) fragaDator();
}

function goraDrag(m) {
  const lagliga = lagligaDrag(s);
  const san = dragNamn(s, m, lagliga);
  const slagRuta = m.k === "ep" ? m.t + (s.tur === "w" ? 8 : -8) : m.t;
  gor(s, m);
  parti.fens.push(tillFen(s));
  parti.san.push(san);
  parti.sista = { f: m.f, t: m.t };
  // Animera
  if (pjasMesh[slagRuta]) { forsvinn(pjasMesh[slagRuta]); pjasMesh[slagRuta] = null; }
  const mesh = pjasMesh[m.f];
  pjasMesh[m.f] = null; pjasMesh[m.t] = mesh;
  if (mesh) {
    mesh.userData.ruta = m.t;
    const ar = m.p.toUpperCase() === "N";
    flytta(mesh, ruta3d(m.t), ar ? 0.7 : 0.18, ar ? 0.42 : 0.32, () => {
      if (m.pr) { mesh.geometry = pjasGeometri(m.pr.toUpperCase()); mesh.userData.p = m.pr; }
    });
  }
  if (m.k === "OO" || m.k === "OOO") {
    const fr = m.k === "OO" ? m.t + 1 : m.t - 2, ti = m.k === "OO" ? m.t - 1 : m.t + 1;
    const torn = pjasMesh[fr];
    pjasMesh[fr] = null; pjasMesh[ti] = torn;
    if (torn) { torn.userData.ruta = ti; flytta(torn, ruta3d(ti), 0.5, 0.42); }
  }
  setTimeout(() => {
    if (iSchack(s)) ljud.schackLjud();
    else if (m.x) ljud.slagLjud(); else ljud.dragLjud();
  }, 280);
  vald = -1; valdaDrag = []; tipsDrag = null;
  visaMarkorer([]);
  kontrolleraSlut();
  sparaParti();
  uppdateraVisning();
  if (!parti.slut && s.tur !== parti.spelare) fragaDator();
}

function kontrolleraSlut() {
  const drag = lagligaDrag(s);
  let slut = null;
  if (drag.length === 0) {
    if (iSchack(s)) slut = { typ: "matt", vinnare: s.tur === "w" ? "b" : "w" };
    else slut = { typ: "patt" };
  } else if (s.halv >= 100) slut = { typ: "50" };
  else if (forLiteMaterial(s)) slut = { typ: "material" };
  else {
    const nu = tillFen(s, true);
    if (parti.fens.filter((f) => f.split(" ").slice(0, 4).join(" ") === nu).length >= 3) slut = { typ: "upprepning" };
  }
  if (slut) {
    parti.slut = slut;
    lage = "slut";
    setTimeout(visaSlut, 1100);
  }
}

function visaSlut() {
  const sl = parti.slut;
  if (!sl) return;
  let ikon = "½", rubrik = "Remi", text = "";
  if (sl.typ === "matt" || sl.typ === "uppgivet") {
    const vann = sl.vinnare === parti.spelare;
    ikon = vann ? "♔" : "♚";
    rubrik = vann ? "Du vann!" : "Datorn vann";
    text = sl.typ === "matt" ? (vann ? "Schack matt – snyggt spelat!" : "Schack matt.") : "Du gav upp.";
    if (vann) ljud.vinstLjud(); else ljud.forlustLjud();
  } else {
    text = { patt: "Patt – den som är på tur har inga lagliga drag men står inte i schack.",
             "50": "50 drag utan slag eller bondedrag.", material: "Ingen av er kan göra matt med det som är kvar.",
             upprepning: "Samma ställning har upprepats tre gånger." }[sl.typ];
  }
  $("slutIkon").textContent = ikon; $("slutRubrik").textContent = rubrik;
  $("slutText").textContent = text + ` (${Math.ceil(parti.san.length / 2)} drag)`;
  visaPanel("slut");
  uppdateraVisning();
}

// ---------- Datorn ----------
let arbetare = null, fragaId = 0, tanker = false;
function nyArbetare() {
  if (arbetare) arbetare.terminate();
  arbetare = new Worker("js/ai.js", { type: "module" });
  arbetare.onmessage = (e) => {
    const { id, drag } = e.data;
    if (id !== fragaId) return;
    if (id < 0) return;
    if (e.data.tips) { visaTips(drag); return; }
    tanker = false;
    if (!drag || lage !== "spel") return;
    const vanta = Math.max(0, tankStart + 450 - performance.now());
    setTimeout(() => {
      if (id !== fragaId || lage !== "spel") return;
      const m = lagligaDrag(s).find((d) => d.f === drag.f && d.t === drag.t && d.pr === drag.pr);
      if (m) goraDrag(m);
    }, vanta);
  };
}
nyArbetare();
let tankStart = 0;

function positionsNycklar() {
  return parti.fens.map((f) => { const x = franFen(f); return x.b.join(",") + x.tur; });
}

function fragaDator() {
  tanker = true; tankStart = performance.now();
  fragaId++;
  arbetare.postMessage({ id: fragaId, fen: tillFen(s), niva: parti.niva, historik: positionsNycklar().slice(0, -1) });
  uppdateraVisning();
}
function avbrytDator() {
  if (tanker || tipsVantar) { nyArbetare(); }
  fragaId++; tanker = false; tipsVantar = false;
}

let tipsVantar = false;
function begarTips() {
  if (lage !== "spel" || tanker || s.tur !== parti.spelare) return;
  tipsVantar = true;
  fragaId++;
  const id = fragaId;
  arbetare.postMessage({ id, fen: tillFen(s), niva: 3, historik: [] });
  const gammal = arbetare.onmessage;
  arbetare.onmessage = (e) => {
    arbetare.onmessage = gammal;
    tipsVantar = false;
    if (e.data.id !== fragaId) return;
    visaTips(e.data.drag);
  };
  $("status").textContent = "Letar efter ett bra drag";
  $("status").classList.add("tanker");
}
function visaTips(drag) {
  tipsDrag = drag;
  uppdateraVisning();
  if (drag) { valjRuta(drag.f); }
}

// ---------- Ångra ----------
function angraDrag() {
  if (!parti || parti.fens.length <= 1 || (lage !== "spel" && lage !== "slut")) return;
  avbrytDator();
  parti.fens.pop(); parti.san.pop();
  while (parti.fens.length > 1 && franFen(parti.fens[parti.fens.length - 1]).tur !== parti.spelare) { parti.fens.pop(); parti.san.pop(); }
  parti.slut = null; parti.sista = null;
  ljud.valLjud();
  startaParti();
}

// ---------- Välja och flytta ----------
const stralen = new THREE.Raycaster(), pekare = new THREE.Vector2(), plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function rutaVid(x, y) {
  pekare.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  stralen.setFromCamera(pekare, kamera);
  const traff = stralen.intersectObjects(pjasGrupp.children, false).find((t) => t.object.scale.x > 0.5);
  if (traff) return traff.object.userData.ruta;
  const p = new THREE.Vector3();
  if (!stralen.ray.intersectPlane(plan, p)) return -1;
  const f = Math.floor(p.x + 4), r = Math.floor(p.z + 4);
  if (f < 0 || f > 7 || r < 0 || r > 7) return -1;
  return r * 8 + f;
}

function valjRuta(i) {
  if (lage !== "spel" || tanker || s.tur !== parti.spelare || tweens.length) return;
  if (i < 0) { vald = -1; valdaDrag = []; visaMarkorer([]); uppdateraVisning(); return; }
  if (vald >= 0) {
    const mojliga = valdaDrag.filter((d) => d.t === i);
    if (mojliga.length === 1) { goraDrag(mojliga[0]); return; }
    if (mojliga.length > 1) { fragaBefordran(mojliga); return; }
    // Rockad: kungen vald och man trycker på ett eget torn
    if (s.b[vald].toUpperCase() === "K" && s.b[i] && s.b[i].toUpperCase() === "R" && farg(s.b[i]) === parti.spelare) {
      const rockad = valdaDrag.find((d) => d.k === ((i & 7) > (vald & 7) ? "OO" : "OOO"));
      if (rockad) { goraDrag(rockad); return; }
    }
  }
  if (s.b[i] && farg(s.b[i]) === parti.spelare) {
    if (vald === i) { vald = -1; valdaDrag = []; }
    else { vald = i; valdaDrag = lagligaDrag(s).filter((d) => d.f === i); ljud.valLjud(); }
  } else { vald = -1; valdaDrag = []; }
  visaMarkorer(valdaDrag);
  uppdateraVisning();
}

function fragaBefordran(drag) {
  vantarBefordran = drag;
  const vit = parti.spelare === "w";
  const symboler = vit ? { Q: "♕", R: "♖", B: "♗", N: "♘" } : { Q: "♛", R: "♜", B: "♝", N: "♞" };
  const el = $("befordranVal");
  el.innerHTML = "";
  for (const typ of "QRBN") {
    const b = document.createElement("button");
    b.textContent = symboler[typ];
    b.onclick = () => {
      const m = vantarBefordran.find((d) => d.pr.toUpperCase() === typ);
      vantarBefordran = null; visaPanel(null);
      if (m) goraDrag(m);
    };
    el.appendChild(b);
  }
  visaPanel("befordran");
}

let nerVid = null;
duk.addEventListener("pointerdown", (e) => { ljud.startaLjud(); nerVid = { x: e.clientX, y: e.clientY }; });
duk.addEventListener("pointerup", (e) => {
  if (!nerVid || Math.hypot(e.clientX - nerVid.x, e.clientY - nerVid.y) > 20) return;
  nerVid = null;
  valjRuta(rutaVid(e.clientX, e.clientY));
});

// ---------- Visning: status, markeringar, slagna pjäser, draglista ----------
const GLYF = { w: { Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙" }, b: { Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" } };
function uppdateraVisning() {
  if (!parti) return;
  // Rutor: senaste draget, vald pjäs, tips, kung i schack
  for (let i = 0; i < 64; i++) { rutMarker[i].material.opacity = 0; }
  const fargRuta = (i, f, o) => { rutMarker[i].material.color.set(f); rutMarker[i].material.opacity = o; };
  if (parti.sista) { fargRuta(parti.sista.f, 0xf3d34a, 0.32); fargRuta(parti.sista.t, 0xf3d34a, 0.42); }
  if (tipsDrag) { fargRuta(tipsDrag.f, 0x4ab8f3, 0.5); fargRuta(tipsDrag.t, 0x4ab8f3, 0.6); }
  if (vald >= 0) fargRuta(vald, 0x5fc24f, 0.55);
  const schack = iSchack(s);
  if (schack) fargRuta(s.kung[s.tur], 0xe23a2a, 0.65);
  for (const m of pjasGrupp.children) m.material = m.userData.ruta === vald ? valdMat[farg(m.userData.p)] : pjasMat[farg(m.userData.p)];

  // Status
  const st = $("status");
  st.classList.toggle("tanker", tanker);
  st.classList.toggle("schack", schack && !parti.slut);
  if (parti.slut) st.textContent = parti.slut.typ === "matt" || parti.slut.typ === "uppgivet"
    ? (parti.slut.vinnare === parti.spelare ? "Du vann!" : "Datorn vann") : "Remi";
  else if (tanker) st.textContent = "Datorn tänker";
  else if (s.tur === parti.spelare && vald >= 0 && s.b[vald].toUpperCase() === "K" && !parti.slut) st.textContent = rockadText();
  else if (s.tur === parti.spelare) st.textContent = schack ? "Schack! Din tur" : tipsDrag ? "Tips: " + rutNamn(tipsDrag.f) + " → " + rutNamn(tipsDrag.t) : "Din tur";
  else st.textContent = schack ? "Schack!" : "Datorns tur";

  // Slagna pjäser och materialfördel
  const kvar = { w: { Q: 0, R: 0, B: 0, N: 0, P: 0 }, b: { Q: 0, R: 0, B: 0, N: 0, P: 0 } };
  for (const p of s.b) if (p && p.toUpperCase() !== "K") kvar[farg(p)][p.toUpperCase()]++;
  const fran = { Q: 1, R: 2, B: 2, N: 2, P: 8 };
  const slagna = (f) => {
    let t = "", v = 0;
    for (const typ of "QRBNP") { const n = Math.max(0, fran[typ] - kvar[f][typ]); t += GLYF[f][typ].repeat(n); v += n * ARVARDE[typ]; }
    return { t, v };
  };
  const mot = parti.spelare === "w" ? "b" : "w";
  const duSlog = slagna(mot), datornSlog = slagna(parti.spelare);
  const diff = Math.round((duSlog.v - datornSlog.v) / 100);
  $("slagnaDu").innerHTML = duSlog.t + (diff > 0 ? `<b>+${diff}</b>` : "");
  $("slagnaDator").innerHTML = datornSlog.t + (diff < 0 ? `<b>+${-diff}</b>` : "");

  // Draglista
  const dl = $("draglista");
  let html = "";
  parti.san.forEach((d, i) => {
    const forstaVit = franFen(parti.fens[0]).tur === "w";
    if (i % 2 === 0) html += `<span><span class="nr">${Math.floor(i / 2) + 1}.</span>`;
    html += `<span class="${i === parti.san.length - 1 ? "sist" : ""}">${d}</span> `;
    if (i % 2 === 1 || i === parti.san.length - 1) html += "</span>";
  });
  dl.innerHTML = html || '<span>Inga drag än</span>';
  dl.scrollLeft = dl.scrollWidth;
}

// ---------- Menyer ----------
const paneler = ["meny", "nytt", "hjalp", "regler", "inst", "paus", "befordran", "slut"];
let tillbakaTill = "meny";
function visaPanel(id) {
  for (const p of paneler) $(p).hidden = p !== id;
  const ispel = lage === "spel" || lage === "paus" || lage === "slut";
  $("hud").hidden = !ispel;
  $("draglista").hidden = !ispel;
}

function visaMeny() {
  lage = "meny";
  avbrytDator();
  const sparat = hamtaParti();
  const kan = sparat && !sparat.slut && sparat.san.length > 0;
  $("knappFortsattParti").hidden = !kan;
  if (kan) {
    const niva = ["", "Nybörjare", "Lätt", "Medel", "Svår"][sparat.niva];
    $("fortsattInfo").textContent = `${sparat.spelare === "w" ? "Vit" : "Svart"} mot ${niva} · drag ${Math.ceil(sparat.san.length / 2)}`;
  }
  // visa det sparade partiet (eller startställningen) på brädet bakom menyn
  parti = kan ? sparat : null;
  satsBakgrund(!parti || parti.spelare === "w");
  s = franFen(kan ? sparat.fens[sparat.fens.length - 1] : START);
  byggPjaser();
  visaMarkorer([]);
  for (const m of rutMarker) m.material.opacity = 0;
  visaPanel("meny");
  anpassaKamera();
}

function pausa() {
  if (lage === "slut") { visaMeny(); return; }
  if (lage !== "spel") return;
  avbrytDator();
  sparaParti();
  lage = "paus";
  visaPanel("paus");
}
function fortsatt() {
  lage = "spel";
  visaPanel(null);
  uppdateraVisning();
  if (s.tur !== parti.spelare && !parti.slut) fragaDator();
}

const NIVA_TEXT = {
  1: "Nybörjare: datorn tänker bara ett drag framåt och gör ofta misstag.",
  2: "Lätt: datorn ser två drag framåt men slarvar ibland.",
  3: "Medel: datorn räknar några drag framåt och tar vara på dina misstag.",
  4: "Svår: datorn tänker upp till ett par sekunder per drag.",
};
function visaVal() {
  document.querySelectorAll("[data-val], [data-inst]").forEach((grp) => {
    const namn = grp.dataset.val || grp.dataset.inst;
    grp.querySelectorAll("button").forEach((b) => b.classList.toggle("vald", String(inst[namn]) === b.dataset.v));
  });
  $("nivaText").textContent = NIVA_TEXT[inst.niva];
}
document.querySelectorAll("[data-val], [data-inst]").forEach((grp) => {
  grp.querySelectorAll("button").forEach((b) => (b.onclick = () => {
    const namn = grp.dataset.val || grp.dataset.inst, gammal = inst[namn];
    inst[namn] = b.dataset.v; sparaInst(); visaVal();
    if (namn === "ljud") { ljud.startaLjud(); ljud.ljudPa(inst.ljud === "pa"); }
    if (namn === "vy") anpassaKamera();
    if (namn === "hjalp") visaMarkorer(valdaDrag);
    if (namn === "grafik" && gammal !== inst.grafik) { sparaParti(); location.reload(); }
  }));
});
visaVal();

$("knappNytt").onclick = () => { tillbakaTill = "meny"; visaPanel("nytt"); };
$("knappStarta").onclick = () => { ljud.startaLjud(); nyttParti(); };
$("knappFortsattParti").onclick = () => { ljud.startaLjud(); parti = hamtaParti(); if (parti) startaParti(); };
$("knappHjalp").onclick = () => { tillbakaTill = "meny"; visaPanel("hjalp"); };
$("knappInst").onclick = () => { tillbakaTill = "meny"; visaPanel("inst"); };
$("knappPausInst").onclick = () => { tillbakaTill = "paus"; visaPanel("inst"); };
$("knappRegler").onclick = () => { tillbakaTill = "meny"; visaPanel("regler"); $("regler").scrollTop = 0; };
$("knappPausRegler").onclick = () => { tillbakaTill = "paus"; visaPanel("regler"); $("regler").scrollTop = 0; };
$("knappPaus").onclick = pausa;
$("knappFortsatt").onclick = fortsatt;
$("knappTillMeny").onclick = visaMeny;
$("knappAngra").onclick = angraDrag;
$("knappTips").onclick = begarTips;
$("knappGeUpp").onclick = () => {
  if (!confirm("Vill du ge upp partiet?")) return;
  parti.slut = { typ: "uppgivet", vinnare: parti.spelare === "w" ? "b" : "w" };
  sparaParti();
  lage = "slut";
  visaSlut();
};
$("knappIgen").onclick = () => { tillbakaTill = "meny"; visaPanel("nytt"); };
$("knappSeBrad").onclick = () => { visaPanel(null); uppdateraVisning(); };
$("knappSlutMeny").onclick = visaMeny;
document.querySelectorAll("[data-tillbaka]").forEach((b) => (b.onclick = () => {
  if (tillbakaTill === "paus") { lage = "paus"; visaPanel("paus"); } else visaPanel(tillbakaTill);
}));
addEventListener("keydown", (e) => {
  if (e.code === "Escape" || e.code === "KeyP") { if (lage === "spel") pausa(); else if (lage === "paus") fortsatt(); }
  if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") angraDrag();
});
// Appen göms (t.ex. telefonen låses): spara och pausa
addEventListener("visibilitychange", () => { if (document.hidden && lage === "spel") pausa(); });

// ---------- Loopen ----------
let senaste = performance.now();
function ruta(nu) {
  requestAnimationFrame(ruta);
  const dt = Math.min(0.05, (nu - senaste) / 1000);
  senaste = nu;
  uppdateraTweens(dt);
  uppdateraKamera(dt, nu / 1000);
  renderare.render(scen, kamera);
}

visaMeny();
requestAnimationFrame(ruta);

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

// För felsökning i konsolen
window.schack = { get s() { return s; }, get parti() { return parti; }, goraDrag, lagligaDrag };
