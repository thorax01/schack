// Pjäsernas 3D-former, ritade med kod: svarvade profiler (LatheGeometry) för de
// runda pjäserna och en utsågad hästprofil för springaren. En ruta är 1 x 1.

import * as THREE from "three";

// Profil som lista av [radie, höjd], nerifrån och upp
function svarva(profil, seg = 40) {
  const pts = profil.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
  const g = new THREE.LatheGeometry(pts, seg);
  g.computeVertexNormals();
  return g;
}

// Gemensam fot för alla pjäser
const FOT = [[0, 0], [0.36, 0], [0.37, 0.03], [0.36, 0.07], [0.31, 0.09], [0.3, 0.12], [0.27, 0.14]];

function slaIhop(lista) {
  const pos = [], nor = [];
  for (let g of lista) {
    g = g.index ? g.toNonIndexed() : g;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
  }
  const ut = new THREE.BufferGeometry();
  ut.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  ut.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return ut;
}

function bonde() {
  return svarva([...FOT, [0.2, 0.2], [0.13, 0.36], [0.11, 0.44], [0.17, 0.46], [0.18, 0.48], [0.11, 0.5],
    [0.16, 0.56], [0.18, 0.62], [0.16, 0.69], [0.1, 0.74], [0, 0.76]]);
}

function torn() {
  const kropp = svarva([...FOT, [0.24, 0.2], [0.2, 0.3], [0.19, 0.6], [0.23, 0.64], [0.26, 0.68], [0.26, 0.86], [0.18, 0.86], [0.18, 0.8], [0, 0.8]]);
  const delar = [kropp];
  // Tinnar: ta bort kropp mellan dem genom att lägga fyra block ovanpå
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const b = new THREE.BoxGeometry(0.1, 0.1, 0.08);
    b.rotateY(-a);
    b.translate(Math.cos(a) * 0.22, 0.91, Math.sin(a) * 0.22);
    delar.push(b);
  }
  return slaIhop(delar);
}

function lopare() {
  const kropp = svarva([...FOT, [0.21, 0.2], [0.13, 0.34], [0.1, 0.56], [0.17, 0.6], [0.18, 0.63], [0.1, 0.66],
    [0.14, 0.72], [0.17, 0.8], [0.15, 0.9], [0.09, 0.98], [0.04, 1.01], [0.06, 1.04], [0.05, 1.08], [0, 1.1]]);
  // Skåra i mitran
  const skara = new THREE.BoxGeometry(0.035, 0.14, 0.36);
  skara.rotateX(0.5);
  skara.translate(0.06, 0.88, 0);
  return slaIhop([kropp]);
}

function dam() {
  const kropp = svarva([...FOT, [0.23, 0.2], [0.14, 0.36], [0.1, 0.7], [0.19, 0.74], [0.2, 0.78], [0.12, 0.81],
    [0.15, 0.86], [0.22, 1.02], [0.18, 1.06], [0.12, 1.07], [0.08, 1.12], [0.04, 1.15], [0, 1.16]]);
  const delar = [kropp];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const k = new THREE.SphereGeometry(0.035, 10, 8);
    k.translate(Math.cos(a) * 0.2, 1.06, Math.sin(a) * 0.2);
    delar.push(k);
  }
  const topp = new THREE.SphereGeometry(0.06, 14, 10);
  topp.translate(0, 1.18, 0);
  delar.push(topp);
  return slaIhop(delar);
}

function kung() {
  const kropp = svarva([...FOT, [0.24, 0.2], [0.15, 0.36], [0.11, 0.76], [0.2, 0.8], [0.21, 0.84], [0.13, 0.87],
    [0.16, 0.92], [0.2, 1.06], [0.16, 1.1], [0.08, 1.12], [0.06, 1.16], [0, 1.17]]);
  const lodrat = new THREE.BoxGeometry(0.07, 0.24, 0.07);
  lodrat.translate(0, 1.27, 0);
  const vagrat = new THREE.BoxGeometry(0.2, 0.07, 0.07);
  vagrat.translate(0, 1.29, 0);
  return slaIhop([kropp, lodrat, vagrat]);
}

function springare() {
  const fot = svarva([...FOT, [0.25, 0.2], [0.22, 0.28], [0, 0.29]]);
  const profil = [[0.24, 0.26], [0.27, 0.48], [0.23, 0.7], [0.13, 0.88], [0.05, 0.98], [0.0, 0.92], [-0.08, 0.93],
    [-0.17, 0.85], [-0.3, 0.68], [-0.33, 0.59], [-0.27, 0.53], [-0.13, 0.56], [-0.05, 0.5], [-0.15, 0.38], [-0.22, 0.26]];
  const form = new THREE.Shape(profil.map(([x, y]) => new THREE.Vector2(x, y)));
  const huvud = new THREE.ExtrudeGeometry(form, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 8 });
  huvud.translate(0, 0, -0.1);
  huvud.computeVertexNormals();
  // Öga på båda sidor
  const delar = [fot, huvud];
  for (const z of [-0.16, 0.16]) {
    const oga = new THREE.SphereGeometry(0.028, 8, 6);
    oga.translate(-0.12, 0.8, z);
    delar.push(oga);
  }
  return slaIhop(delar);
}

let cache = null;
export function pjasGeometri(typ) {
  if (!cache) cache = { P: bonde(), R: torn(), B: lopare(), Q: dam(), K: kung(), N: springare() };
  return cache[typ];
}
