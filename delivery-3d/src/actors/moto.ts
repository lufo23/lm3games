// La moto: tres modelos dibujados con código, manejo arcade, saltos y caídas de caricatura.
import * as THREE from 'three';
import { mergeGeometries, paint, type Box } from '../world/builder';
import { canvasTex, mats } from '../world/materials';
import { circleBox, lightMat, skin } from './car';
import { cerroWall, rampY, relief, CERRO, enTecho, inCerro, techoY } from '../world/grid';
import { costaWall } from '../world/costa';
import { TOUCH } from '../device';
import { BRAND, drawLogo } from '../brand';
import { Character, type Look } from './character';

export const R = 0.31; // radio de la llanta
const FRONT = 0.68, REAR = -0.62;

const clean = (g: THREE.BufferGeometry) => { if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.clearGroups(); return g; };
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return clean(paint(g, c)); };
const blob = (rx: number, ry: number, rz: number, x: number, y: number, z: number, c: string, tilt = 0) => { const g = new THREE.SphereGeometry(1, TOUCH ? 12 : 18, TOUCH ? 7 : 12); g.scale(rx, ry, rz); if (tilt) g.rotateX(tilt); g.translate(x, y, z); return clean(paint(g, c)); };
const tube = (pts: [number, number, number][], r: number, c: string) => clean(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), TOUCH ? 7 : 14, r, TOUCH ? 5 : 8), c));
const drum = (r: number, w: number, x: number, y: number, z: number, c: string) => { const g = new THREE.CylinderGeometry(r, r, w, 16); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return clean(paint(g, c)); };

/** Volumen curvo a lo largo de la moto: cortes [z, y, medio ancho, alto hacia arriba, alto hacia abajo]. */
type Cut = [number, number, number, number, number];
const hull = (cuts: Cut[], c: string, n = 2.6, seg = TOUCH ? 12 : 20) => {
  const rows = cuts.map(([z, y, w, u, d]) => Array.from({ length: seg + 1 }, (_, i): [number, number, number] => { const a = (i / seg) * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), p = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / n); return [p(C) * w, y + p(S) * (S > 0 ? u : d), z]; }));
  const cap = (r: [number, number, number][], z: number, y: number) => r.map((): [number, number, number] => [0, y, z]), a = cuts[0], b = cuts[cuts.length - 1];
  return clean(skin([cap(rows[0], a[0], a[1]), ...rows, cap(rows[0], b[0], b[1])], c, a[0] > b[0]));
};
const disc = (r: number, w: number, x: number, y: number, z: number, c: string) => { const g = new THREE.CylinderGeometry(r, r, w, 22); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return clean(paint(g, c)); };

interface Style { main: string; tank: string; trim: string; seat: string; metal: string }
const STYLE: Style[] = [
  { main: '#a8553c', tank: '#7f8f86', trim: '#6d6357', seat: '#6a4a35', metal: '#8d8274' },
  { main: '#2487d8', tank: '#2487d8', trim: '#ffffff', seat: '#22252c', metal: '#c9ced4' },
  { main: '#17181f', tank: '#17181f', trim: '#d6ff3f', seat: '#17181f', metal: '#e2e5ea' },
  { main: '#ff2e88', tank: '#ff2e88', trim: '#d6ff3f', seat: '#2a1c5e', metal: '#d9dde2' },
  { main: '#c9962a', tank: '#c9962a', trim: '#17181f', seat: '#17181f', metal: '#e8c878' },
];

function wheel(level: number, look = level) {
  const s = STYLE[look], parts = [clean(paint(new THREE.TorusGeometry(R - 0.12, 0.018, 6, 22), level === 2 ? s.trim : s.metal))];
  { const t = new THREE.TorusGeometry(R - 0.052, 0.058, TOUCH ? 6 : 8, 40), p = t.attributes.position; for (let i = 0; i < p.count; i++) { const q = i % 41, d = Math.hypot(p.getX(i), p.getY(i)); if (q % 2 && d > R - 0.03) { p.setX(i, p.getX(i) * 0.975); p.setY(i, p.getY(i) * 0.975); } } t.computeVertexNormals(); parts.push(clean(paint(t, '#141517'))); const k = new THREE.CylinderGeometry(0.115, 0.115, 0.012, 22); k.rotateX(Math.PI / 2); k.translate(0, 0, 0.05); parts.push(clean(paint(k, '#aeb4bb'))); }
  const n = level === 2 ? 5 : 14;
  for (let i = 0; i < n; i++) { const g = new THREE.BoxGeometry(level === 2 ? 0.045 : 0.012, (R - 0.12) * 2, 0.02); g.rotateZ((i / n) * Math.PI); parts.push(clean(paint(g, s.metal))); }
  const g = mergeGeometries(parts, false)!; g.rotateY(Math.PI / 2); g.deleteAttribute('uv');
  const hub = drum(0.05, 0.13, 0, 0, 0, s.metal); hub.deleteAttribute('uv');
  return mergeGeometries([g, hub], false)!;
}

function body(level: number, look = level) {
  const s = STYLE[look], p: THREE.BufferGeometry[] = [], li: THREE.BufferGeometry[] = [];
  // Chasis y motor
  p.push(tube([[0, 0.8, 0.42], [0, 0.5, 0.3], [0, 0.3, 0.05], [0, 0.32, -0.3]], 0.028, '#2a2c31'), tube([[0, 0.78, 0.38], [0, 0.72, 0], [0, 0.68, -0.5]], 0.028, '#2a2c31'));
  // Motor: cárter, cilindro inclinado con aletas, culata, tapas y carburador
  p.push(hull([[-0.17, 0.36, 0.09, 0.1, 0.09], [-0.08, 0.36, 0.125, 0.13, 0.12], [0.1, 0.35, 0.125, 0.12, 0.12], [0.22, 0.33, 0.09, 0.09, 0.08]], '#5b5f66', 3.4), disc(0.098, 0.3, 0, 0.37, -0.03, s.metal), disc(0.06, 0.32, 0, 0.37, -0.03, '#4a4d54'), disc(0.066, 0.29, 0, 0.35, 0.12, '#7b8087'));
  p.push(box(0.14, 0.27, 0.13, 0, 0.55, 0.17, '#4a4d54', 0.3)); for (let i = 0; i < 9; i++) p.push(box(0.2, 0.009, 0.19, 0, 0.455 + i * 0.024, 0.14 + i * 0.0072, i % 2 ? '#8a8f96' : '#777c83', 0.3)); p.push(box(0.16, 0.07, 0.16, 0, 0.7, 0.215, '#6a6e76', 0.3), box(0.08, 0.08, 0.1, 0, 0.6, 0.04, '#8d9299'), tube([[0.05, 0.71, 0.22], [0.1, 0.76, 0.12], [0.06, 0.74, -0.02]], 0.006, '#121315'));
  for (const k of [1, -1]) p.push(tube([[k * 0.09, 0.34, -0.1], [k * 0.09, R, REAR]], 0.025, s.metal), tube([[k * 0.11, 0.62, -0.42], [k * 0.11, 0.36, REAR + 0.03]], 0.032, k > 0 ? '#c23b2e' : '#c23b2e'), drum(0.018, 0.34, 0, 0.3, 0, '#2a2c31'));
  // Escape
  p.push(tube([[0.12, 0.45, 0.24], [0.15, 0.24, 0.16], [0.16, 0.24, -0.2], [0.17, 0.34, -0.7]], 0.032, level ? '#b9bec5' : '#7a4a2e'), tube([[0.17, 0.27, -0.28], [0.18, 0.36, -0.82]], 0.052, level ? s.metal : '#8a6a4e'));
  // Cadena, estribos, pata, batería y resortes
  p.push(box(0.02, 0.05, 0.6, -0.12, 0.36, -0.32, '#26272b', 0.05), drum(0.085, 0.02, -0.12, R, REAR, '#8a8d92'), drum(0.05, 0.02, -0.12, 0.37, -0.03, '#8a8d92'), drum(0.02, 0.62, 0, 0.29, 0.1, '#1b1c1f'), tube([[-0.13, 0.28, 0.04], [-0.24, 0.12, -0.1]], 0.014, '#2a2c31'), box(0.05, 0.13, 0.12, -0.13, 0.62, -0.08, '#1d1e22'));
  for (const k of [1, -1]) { p.push(box(0.09, 0.03, 0.06, k * 0.3, 0.29, 0.1, '#111214')); for (let i = 0; i < 6; i++) { const t = i / 6, g = new THREE.TorusGeometry(0.038, 0.009, 5, 10); g.rotateX(Math.PI / 2); g.translate(k * 0.11, 0.4 + t * 0.2, REAR + 0.05 + t * 0.15); p.push(clean(paint(g, '#d9dde0'))); } }
  // Tanque, asiento, tapas y cola: volúmenes curvos distintos en cada moto
  if (level === 2) {
    p.push(hull([[0.44, 0.82, 0.07, 0.05, 0.06], [0.36, 0.84, 0.15, 0.1, 0.1], [0.2, 0.86, 0.17, 0.12, 0.13], [0.04, 0.83, 0.13, 0.09, 0.11], [-0.06, 0.8, 0.09, 0.03, 0.08]], s.tank, 2.8));
    for (const k of [1, -1]) p.push(hull([[0.5, 0.7, 0.02, 0.1, 0.1], [0.4, 0.66, 0.028, 0.17, 0.2], [0.2, 0.58, 0.028, 0.18, 0.2], [0.02, 0.52, 0.018, 0.08, 0.12]], s.main).translate(k * 0.155, 0, 0), hull([[0.47, 0.71, 0.008, 0.02, 0.02], [0.24, 0.66, 0.01, 0.022, 0.03], [0.05, 0.58, 0.008, 0.01, 0.02]], s.trim).translate(k * 0.186, 0, 0));
    p.push(hull([[0.3, 0.3, 0.1, 0.06, 0.07], [0.12, 0.27, 0.13, 0.06, 0.08], [-0.16, 0.27, 0.11, 0.05, 0.07]], s.main), hull([[0, 0.8, 0.09, 0.03, 0.05], [-0.14, 0.8, 0.13, 0.035, 0.05], [-0.34, 0.83, 0.13, 0.04, 0.06], [-0.4, 0.88, 0.11, 0.04, 0.06], [-0.66, 0.93, 0.08, 0.035, 0.05]], s.seat, 3.2), hull([[-0.2, 0.74, 0.1, 0.05, 0.06], [-0.44, 0.8, 0.12, 0.07, 0.08], [-0.72, 0.88, 0.085, 0.05, 0.05], [-0.92, 0.94, 0.03, 0.02, 0.02]], s.main), box(0.19, 0.012, 0.3, 0, 0.852, -0.62, s.trim, 0.24));
    for (let i = 0; i < 7; i++) p.push(box(0.2, 0.012, 0.03, 0, 0.43 + i * 0.03, 0.4, '#121315')); // radiador
  } else {
    p.push(hull(level ? [[0.44, 0.79, 0.06, 0.05, 0.06], [0.34, 0.81, 0.13, 0.1, 0.11], [0.18, 0.82, 0.155, 0.12, 0.12], [0.02, 0.8, 0.125, 0.08, 0.09], [-0.08, 0.78, 0.08, 0.03, 0.06]] : [[0.44, 0.78, 0.05, 0.04, 0.05], [0.36, 0.79, 0.11, 0.09, 0.09], [0.2, 0.8, 0.14, 0.115, 0.1], [0.02, 0.78, 0.11, 0.07, 0.08], [-0.08, 0.76, 0.06, 0.03, 0.05]], s.tank));
    for (const k of [1, -1]) p.push(hull([[0.36, 0.8, 0.008, 0.02, 0.02], [0.18, 0.81, 0.01, 0.028, 0.028], [0.02, 0.79, 0.008, 0.012, 0.012]], s.trim).translate(k * (level ? 0.15 : 0.134), 0, 0), hull([[-0.06, 0.6, 0.02, 0.06, 0.06], [-0.2, 0.6, 0.035, 0.12, 0.11], [-0.38, 0.62, 0.02, 0.07, 0.05]], s.main).translate(k * 0.1, 0, 0));
    if (level) for (const k of [1, -1]) p.push(hull([[0.48, 0.74, 0.015, 0.05, 0.05], [0.36, 0.7, 0.025, 0.1, 0.13], [0.16, 0.66, 0.02, 0.08, 0.1]], s.main).translate(k * 0.15, 0, 0));
    p.push(hull([[-0.02, 0.8, 0.08, 0.03, 0.05], [-0.14, 0.8, 0.12, 0.045, 0.06], [-0.4, 0.82, 0.13, 0.055, 0.06], [-0.6, 0.84, 0.12, 0.05, 0.05], [-0.7, 0.84, 0.08, 0.03, 0.03]], s.seat, 3.2));
    p.push(tube([[0.12, 0.8, -0.62], [0.12, 0.82, -0.88], [-0.12, 0.82, -0.88], [-0.12, 0.8, -0.62]], 0.014, s.metal), box(0.26, 0.012, 0.03, 0, 0.83, -0.72, s.metal), box(0.26, 0.012, 0.03, 0, 0.83, -0.8, s.metal));
    if (level) p.push(hull([[-0.3, 0.74, 0.1, 0.04, 0.05], [-0.6, 0.78, 0.09, 0.05, 0.05], [-0.86, 0.8, 0.05, 0.03, 0.03]], s.main));
  }
  // Guardabarro como lámina fina sobre la llanta
  const fender = (z: number, from: number, to: number, c: string) => clean(skin(Array.from({ length: 15 }, (_, i) => { const a = from + ((to - from) * i) / 14; return Array.from({ length: 9 }, (_, j): [number, number, number] => { const q = (j / 8 - 0.5) * 2, r = R + 0.06 - q * q * 0.045; return [q * 0.085, R + Math.sin(a) * r, z + Math.cos(a) * r]; }); }), c, true));
  p.push(fender(REAR, level === 2 ? 2.5 : 3.3, level ? 1.3 : 0.9, level ? s.main : '#c9b27a'), fender(REAR, level === 2 ? 2.5 : 3.3, level ? 1.3 : 0.9, '#1b1c1f').scale(0.98, 1, 1).translate(0, -0.006, 0));
  p.push(box(0.19, 0.13, 0.012, 0, 0.56, -0.98, '#f7f6ee', 0.2), ...[0, 1, 2, 4, 5].map((i) => box(0.017, 0.045, 0.004, -0.062 + i * 0.025, 0.555, -0.988, '#15161a', 0.2)), box(0.03, 0.2, 0.1, 0, 0.64, -0.93, '#2a2c31', 0.3));
  li.push(box(0.15, 0.07, 0.05, 0, 0.75, -0.91, '#ff2030'));
  for (const k of [1, -1]) li.push(box(0.05, 0.045, 0.045, k * 0.13, 0.72, -0.88, '#ff9d2e'));
  if (!level) {
    // Óxido, cinta plateada, asiento parchado y un tenedor sosteniendo la tapa
    p.push(blob(0.05, 0.035, 0.07, 0.115, 0.84, 0.25, '#7a4326'), blob(0.03, 0.03, 0.05, -0.12, 0.78, 0.13, '#7a4326'), box(0.245, 0.02, 0.09, 0, 0.885, -0.2, '#c7ccd1'), box(0.245, 0.02, 0.07, 0, 0.885, -0.48, '#c7ccd1', 0.2), box(0.008, 0.06, 0.2, 0.142, 0.6, -0.24, '#c7ccd1', 0.7), box(0.004, 0.02, 0.22, 0.15, 0.52, -0.1, '#e9ecef', 0.5));
  }
  return { solid: mergeGeometries(p, false)!, lights: mergeGeometries(li, false)! };
}

/** Lo que gira con el timón: horquilla, faro, manubrio y espejos. Origen en el eje de dirección. */
function steering(level: number, look = level) {
  const s = STYLE[look], p: THREE.BufferGeometry[] = [], li: THREE.BufferGeometry[] = [];
  for (const k of [1, -1]) {
    p.push(tube([[k * 0.09, 0.95, 0.4], [k * 0.09, R, FRONT]], 0.024, s.metal), tube([[0, 0.97, 0.4], [k * 0.18, 1.02, 0.37], [k * 0.33, 1.0, 0.27]], 0.016, '#2a2c31'), drum(0.024, 0.12, k * 0.33, 0.995, 0.265, level === 2 ? s.trim : '#1a1b1e'));
    if (level || k > 0) p.push(tube([[k * 0.22, 1.02, 0.35], [k * 0.27, 1.16, 0.37]], 0.008, '#2a2c31'), blob(0.065, 0.045, 0.012, k * 0.28, 1.19, 0.37, '#9fc3d6'));
    li.push(box(0.05, 0.045, 0.045, k * 0.15, 0.86, 0.5, '#ff9d2e'));
  }
  const f = clean(skin(Array.from({ length: 13 }, (_, i) => { const a = 0.35 + (i / 12) * 1.75; return Array.from({ length: 9 }, (_, j): [number, number, number] => { const q = (j / 8 - 0.5) * 2, r = R + 0.045 - q * q * 0.05; return [q * 0.078, R + Math.sin(a) * r, FRONT + Math.cos(a) * r]; }); }), level ? s.main : '#6d8a94', false)); p.push(f);
  // Freno, botellas, tablero, palancas y cables
  p.push(box(0.05, 0.1, 0.07, 0.1, R + 0.06, FRONT - 0.1, '#1b1c1f', -0.4)); for (const k of [1, -1]) { p.push(tube([[k * 0.09, 0.52, 0.62], [k * 0.09, R - 0.02, FRONT]], 0.034, level ? '#2a2c31' : '#7d7466'), tube([[k * 0.24, 1.01, 0.36], [k * 0.36, 0.985, 0.35]], 0.007, '#c9ced4'), box(0.05, 0.045, 0.06, k * 0.24, 1.015, 0.33, '#121315')); p.push(tube([[k * 0.2, 1.02, 0.37], [k * 0.14, 0.98, 0.52], [k * 0.05, 0.8, 0.46]], 0.006, '#121315')); }
  for (const k of level === 2 ? [0] : [1, -1]) { const g = new THREE.CylinderGeometry(level === 2 ? 0.075 : 0.042, 0.04, 0.05, 18); g.rotateX(0.7); g.translate(k * 0.052, 1.04, 0.45); p.push(clean(paint(g, '#121315'))); const d = new THREE.CylinderGeometry(level === 2 ? 0.066 : 0.034, 0.034, 0.004, 18); d.rotateX(0.7); d.translate(k * 0.052, 1.06, 0.433); p.push(clean(paint(d, level === 2 ? '#7fd6ff' : '#f4f2e6'))); }
  if (level === 2) { p.push(hull([[0.4, 0.93, 0.13, 0.1, 0.12], [0.52, 0.91, 0.14, 0.1, 0.12], [0.63, 0.87, 0.1, 0.06, 0.08], [0.7, 0.84, 0.03, 0.02, 0.03]], s.main), clean(skin(Array.from({ length: 7 }, (_, i) => Array.from({ length: 9 }, (_, j): [number, number, number] => { const v = i / 6, q = (j / 8 - 0.5) * 2; return [q * (0.12 - v * 0.03), 0.98 + v * 0.2, 0.58 - v * 0.14 - q * q * 0.08]; })), '#14212c', false))); li.push(blob(0.05, 0.024, 0.03, 0.065, 0.875, 0.635, '#fffbe0'), blob(0.05, 0.024, 0.03, -0.065, 0.875, 0.635, '#fffbe0')); }
  else { const h = hull([[0.42, 0.9, 0.05, 0.05, 0.05], [0.47, 0.9, 0.09, 0.09, 0.09], [0.55, 0.9, 0.1, 0.1, 0.1]], level ? s.main : s.tank, 2), r = new THREE.TorusGeometry(0.097, 0.009, 8, 24); r.translate(0, 0.9, 0.553); p.push(h, clean(paint(r, '#c9ced4'))); li.push(blob(0.09, 0.09, 0.035, 0, 0.9, 0.55, '#fff6c8')); if (level) p.push(clean(skin(Array.from({ length: 6 }, (_, i) => Array.from({ length: 7 }, (_, j): [number, number, number] => { const v = i / 5, q = (j / 6 - 0.5) * 2; return [q * (0.11 - v * 0.03), 1 + v * 0.13, 0.53 - v * 0.07 - q * q * 0.05]; })), '#14212c', false))); }
  return { solid: mergeGeometries(p, false)!, lights: mergeGeometries(li, false)! };
}

const logo = canvasTex(320, 256, drawLogo, false);
const logoMat = new THREE.MeshStandardMaterial({ map: logo, roughness: 0.7 });

function bagMesh(level: number) {
  const g = new THREE.Group(), w = [0.46, 0.5, 0.56][level], h = [0.44, 0.5, 0.58][level], d = [0.38, 0.42, 0.46][level], c = [BRAND.worn, BRAND.main, BRAND.main][level];
  const p = [box(w, h, d, 0, 0, 0, c), box(w + 0.02, 0.05, d + 0.02, 0, h / 2 - 0.06, 0, level ? BRAND.edge : '#5d4a55')];
  if (!level) p.push(box(w + 0.012, 0.055, d * 0.5, 0, -0.18, -d * 0.26, '#c7ccd1'), box(0.045, h * 0.8, 0.012, -w * 0.45, 0, -d / 2 - 0.006, '#c7ccd1'), box(0.13, 0.1, 0.014, w * 0.34, h * 0.24, -d / 2 - 0.004, '#c99a62'), box(w * 0.9, 0.02, d * 0.9, 0.02, h / 2 + 0.02, 0.01, BRAND.worn, 0.1));
  if (level === 2) p.push(box(w + 0.015, 0.03, d + 0.015, 0, -h / 2 + 0.07, 0, '#f4f4f4'));
  const m = new THREE.Mesh(mergeGeometries(p, false)!, mats.soft); m.castShadow = true; g.add(m);
  const l = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, h * 0.76), logoMat); l.position.set(0, -0.03, -d / 2 - (level ? 0.004 : 0.002)); l.rotation.y = Math.PI; g.add(l);
  if (level === 2) { const n = new THREE.Mesh(mergeGeometries([box(w * 0.94, 0.025, 0.01, 0, h * 0.4, -d / 2 - 0.012, '#d6ff3f'), box(w * 0.94, 0.025, 0.01, 0, -h * 0.44, -d / 2 - 0.012, '#d6ff3f')], false)!, mats.neon); g.add(n); }
  g.position.set(0, 0.3, -0.15 - d / 2); if (!level) g.rotation.z = 0.06;
  return g;
}

export const HERO: Look = { body: 'm', skin: '#c98f63', hair: '#1f1612', hairStyle: 0, shirt: BRAND.main, pants: '#33415e', shoes: '#f2f2f2', rider: true };

export interface MotoStats { max: number; acc: number; stop: number }
export interface RideInput { gas: number; steer: number; drift: boolean; trick?: boolean; /** Ayuda: el caballito se equilibra solo y perdona caídas chuecas. */ assist?: boolean }
/** Ángulo del caballito: zona que da puntos y punto en que te vas de espaldas. */
export const WHEELIE = { from: 0.3, to: 0.98, crash: 1.2 };
const G = 11.5;

type Ground = (x: number, z: number, y?: number) => number;
export class Moto {
  root = new THREE.Group();
  private lean = new THREE.Group(); private front = new THREE.Group();
  private wf = new THREE.Mesh(); private wr = new THREE.Mesh();
  rider = new Character(HERO);
  private bag?: THREE.Group; private bite: THREE.Mesh;
  pos = new THREE.Vector3(); vel = new THREE.Vector2(); h = 0; steer = 0;
  stats: MotoStats = { max: 13, acc: 6, stop: 15 };
  /** Golpe del último cuadro, en m/s. */
  impact = 0; slip = 0; private y = 0; private vy = 0; private hop = 0; private lastV = 0; private pitch = 0;
  /** Caballito e invertido, en radianes; superman de 0 a 1; giro en el aire. */
  wheelie = 0; stoppie = 0; superman = 0; spin = 0; flip = 0; /** Segundos de turbo que quedan. */ boost = 0; private wv = 0; private stopT = 0; private ayuda = false; /** Segundos en caballito: con ayuda, el equilibrio se va cansando. */ private tired = 0; private slope = 0; private ramp = 0; airT = 0;
  /** Segundos que duró el salto que acaba de terminar, y si cayó mal. */
  landed = 0; bad = false; vueltas = 0; mortales = 0;
  /** Pendiente del suelo hacia adelante: solo en el cerro y la bajada. */ private grade = 0;
  /** Saltó la valla del cerro y va volando sobre los techos. */ over = false; /** Segundos del vuelo que acaba de terminar, y rebotes en techos. */ flew = 0; techos = 0; private flyT = 0; private roof = 0;
  fall = 0; private throwD = 2; private side = 1; wobble = 0; private t = 0;

  constructor() {
    this.root.add(this.lean); this.lean.add(this.front, this.wr, this.rider.root);
    this.rider.mode = 'ride';
    // Casco abierto
    const hp = [clean(paint(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), '#d6ff3f')), box(0.24, 0.018, 0.1, 0, 0.012, 0.19, '#2a0a3a', 0.2), box(0.07, 0.02, 0.3, 0, 0.196, -0.01, BRAND.main), clean(paint(new THREE.TorusGeometry(0.2, 0.012, 6, 26).rotateX(Math.PI / 2), '#17101f')), clean(paint(new THREE.SphereGeometry(0.212, 20, 8, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.27, Math.PI * 0.16), '#1a2030')), box(0.02, 0.16, 0.012, 0.187, -0.07, 0.03, '#17101f'), box(0.02, 0.16, 0.012, -0.187, -0.07, 0.03, '#17101f'), box(0.09, 0.05, 0.02, 0, 0.07, -0.196, '#ffffff', 0.35)];
    const hel = new THREE.Mesh(mergeGeometries(hp, false)!, mats.gloss); hel.position.set(0, 0.245, -0.012); hel.scale.set(1, 1.05, 1.06); hel.castShadow = true; this.rider.bones.head.add(hel);
    this.bite = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: '#e8a53a', roughness: 0.6 })); this.bite.position.set(-0.015, -0.29, 0.03); this.bite.visible = false; this.rider.bones.foreR.add(this.bite);
    this.dress(0, 0);
  }

  dress(moto: number, bag: number, look = moto) {
    for (const g of [this.lean, this.front]) for (const o of [...g.children]) if (o.userData.skin) { (o as THREE.Mesh).geometry.dispose(); g.remove(o); }
    const b = body(moto, look), s = steering(moto, look), put = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material) => { const me = new THREE.Mesh(geo, m); me.userData.skin = true; me.castShadow = m !== lightMat; me.receiveShadow = true; g.add(me); };
    put(this.lean, b.solid, mats.gloss); put(this.lean, b.lights, lightMat);
    this.front.position.set(0, 0, 0.4); for (const g of [s.solid, s.lights]) g.translate(0, 0, -0.4); put(this.front, s.solid, mats.gloss); put(this.front, s.lights, lightMat);
    const w = wheel(moto, look); this.wf.geometry.dispose(); this.wr.geometry.dispose(); this.wf.geometry = w; this.wr.geometry = w.clone();
    for (const m of [this.wf, this.wr]) { m.material = mats.gloss; m.castShadow = true; } this.wf.position.set(0, R, FRONT - 0.4); this.wr.position.set(0, R, REAR); this.front.add(this.wf);
    this.bag?.removeFromParent(); this.bag = bagMesh(bag); this.rider.bones.spine.add(this.bag);
  }

  get speed() { return this.vel.x * Math.sin(this.h) + this.vel.y * Math.cos(this.h); }
  get air() { return this.hop > 0.02; }
  place(x: number, z: number, h: number, y: number) { this.pos.set(x, y, z); this.y = y; this.h = h; this.vel.set(0, 0); this.steer = this.hop = this.vy = this.fall = 0; this.calm(); this.sync(0); }
  jump(v: number) { if (!this.air) this.vy = v; }
  private calm() { this.wheelie = this.stoppie = this.superman = this.spin = this.flip = this.boost = this.wv = this.airT = this.landed = this.ramp = this.flyT = this.techos = 0; this.bad = this.over = false; }
  crash(dist: number) { this.calm(); this.fall = 2; this.throwD = dist; this.side = Math.random() < 0.5 ? 1 : -1; }

  update(dt: number, inp: RideInput, boxes: Box[], groundY: Ground) {
    this.t += dt; this.impact = 0; this.landed = this.flew = 0;
    if (this.fall > 0) { this.fall = Math.max(0, this.fall - dt); this.vel.multiplyScalar(Math.exp(-dt * 3.2)); this.slide(dt, boxes); this.ground(dt, groundY); this.sync(dt); return; }
    this.boost = Math.max(0, this.boost - dt); const s = this.boost ? { max: this.stats.max * 1.28, acc: this.stats.acc * 1.9, stop: this.stats.stop } : this.stats, fx = Math.sin(this.h), fz = Math.cos(this.h); let v = this.speed, lat = this.vel.x * fz - this.vel.y * fx;
    if (this.air) { /* en el aire ni acelera ni frena */ }
    else if (inp.gas > 0) v += (v < 0 ? s.stop : s.acc * Math.max(0, 1 - (Math.max(0, v) / s.max) ** 3) + (v > s.max ? -5 : 0)) * inp.gas * dt;
    else if (inp.gas < 0) {
      // Frena a fondo, se planta un instante y recién ahí retrocede
      if (v > 0) { v = Math.max(0, v - s.stop * (this.stoppie > 0.1 || (inp.trick && this.wheelie < 0.12) ? 0.26 : inp.drift ? 0.38 : 1) * dt); this.stopT = 0.3; } else if (this.stopT > 0) this.stopT -= dt; else if (v > -4.5) v -= 7 * dt;
    }
    else v -= Math.sign(v) * Math.min(Math.abs(v), (v > s.max ? 7 : 2.6) * dt);
    if (inp.drift && !this.air) v -= Math.sign(v) * Math.min(Math.abs(v), (inp.gas < 0 ? 0 : 8) * dt);
    // Piruetas: en el piso caballito o invertido, en el aire superman o vuelta
    const T = !!inp.trick, ease = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-dt * k)), nose = T && inp.gas < 0 && v > 2 && this.wheelie < 0.12;
    if (this.air) {
      const full = Math.PI * 2, turn = T && Math.abs(inp.steer) > 0.35, back = T && !turn && inp.gas < 0;
      if (turn) this.spin += Math.sign(inp.steer) * 8.6 * dt; else this.spin = ease(this.spin, Math.round(this.spin / full) * full, 8);
      if (back) this.flip += 8.8 * dt; else this.flip = ease(this.flip, Math.round(this.flip / full) * full, 8);
      this.superman = ease(this.superman, T && !turn && !back ? 1 : 0, T ? 9 : 14); this.wheelie = ease(this.wheelie, 0, 5); this.wv = 0;
    } else {
      this.superman = ease(this.superman, 0, 14); const up = T && !nose && v > 3.2;
this.ayuda = !!inp.assist; this.tired = up ? this.tired + dt : Math.max(0, this.tired - dt * 3);
      if (this.ayuda) {
        // Busca sola el punto de equilibrio; pasados unos segundos se va yendo hacia atrás
        const goal = up ? 0.72 + Math.sin(this.t * 2.6) * 0.05 + Math.max(0, this.tired - 5) * 0.13 : 0; this.wv += ((goal - this.wheelie) * (up ? 26 : 34) - this.wv * (up ? 8 : 9) - (inp.gas < 0 ? 7 : 0)) * dt;
      } else this.wv += ((up ? 3.3 : -3.6) + Math.max(0, this.wheelie - WHEELIE.to) * 5 - this.wv * 2.1 - (inp.gas < 0 ? 7 : 0)) * dt;
      this.wheelie += this.wv * dt; if (this.wheelie <= 0) { this.wheelie = 0; this.wv = Math.max(0, this.wv); }
      this.stoppie = ease(this.stoppie, nose ? 0.62 : 0, nose ? 5 : 8);
    }
    if (!this.air && this.grade && Math.abs(v) > 1) v -= THREE.MathUtils.clamp(this.grade * 34, -3, 4) * dt;
    // Timón directo: responde rápido, y a más velocidad gira menos para que no se vaya
    const want = inp.steer + (this.wobble ? Math.sin(this.t * 5.3) * this.wobble : 0);
    this.steer += (want - this.steer) * (1 - Math.exp(-dt * (Math.abs(want) < 0.05 || want * this.steer < 0 ? 20 : 12)));
    // En curva cerrada afloja sola, para no irse contra la vereda
    if (!this.air && Math.abs(this.steer) > 0.6 && v > 9.5) v -= (v - 9.5) * 1.5 * (Math.abs(this.steer) - 0.6) * 2.5 * dt;
    const a = Math.abs(v), rate = THREE.MathUtils.lerp(2.9, 1.5, Math.min(1, a / 21)) * Math.min(1, a / 2.6) * Math.sign(v || 1);
    this.h += this.steer * rate * (this.air ? 0.35 : 1 - Math.min(0.5, this.wheelie * 0.6)) * (inp.drift && a > 4 ? 1.55 : 1) * dt;
    const nfx = Math.sin(this.h), nfz = Math.cos(this.h), wx = fx * v + fz * lat, wz = fz * v - fx * lat;
    const nv = wx * nfx + wz * nfz; let nl = wx * nfz - wz * nfx; nl *= Math.exp(-dt * (inp.drift ? 2.4 : 13));
    const keep = Math.sign(nv || 1) * Math.min(Math.abs(v), Math.hypot(nv, nl));
    this.vel.set(nfx * keep + nfz * nl, nfz * keep - nfx * nl); this.slip = Math.abs(nl);
    this.slide(dt, boxes); this.ground(dt, groundY); this.sync(dt);
  }

  private slide(dt: number, boxes: Box[]) {
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.y * dt; const g = this.over ? this.pos.y : Math.abs(this.y) < 0.4 ? 0 : this.y; this.roof = 0;
    if (this.over) for (const b of boxes) if (b.y1 > 0.8 && b.y1 < this.pos.y + 0.5 && this.pos.x > b.x0 && this.pos.x < b.x1 && this.pos.z > b.z0 && this.pos.z < b.z1) this.roof = Math.max(this.roof, b.y1);
    for (const off of [0.5, -0.4]) { const cx = this.pos.x + Math.sin(this.h) * off, cz = this.pos.z + Math.cos(this.h) * off; for (const b of boxes) { if (b.y1 < 0.3 + g || b.y0 > 1.4 + g || b.y1 < this.pos.y) continue; const hit = circleBox(cx, cz, 0.36, b); if (hit) this.bounce(hit.nx, hit.nz, hit.d, off); } }
    const w = cerroWall(this.pos.x, this.pos.z) ?? costaWall(this.pos.x, this.pos.z);
    // En el aire se puede pasar por encima de la valla del cerro
    if (w && this.air && inCerro(this.pos.x, this.pos.z) && (this.over || this.hop > 0.4) && this.pos.y + 0.35 > techoY(this.pos.x, this.pos.z)) this.over = true;
    else if (w) this.bounce(w.nx, w.nz, w.d, 0.5);
  }
  /** Choque contra algo que se mueve a (ox, oz). Resbala por los lados y solo frena si es de frente. */
  bounce(nx: number, nz: number, d: number, off: number, ox = 0, oz = 0) {
    this.pos.x += nx * d; this.pos.z += nz * d; const vn = (this.vel.x - ox) * nx + (this.vel.y - oz) * nz;
    if (vn < 0) { this.impact = Math.max(this.impact, -vn); this.vel.x -= nx * vn * 1.1; this.vel.y -= nz * vn * 1.1; const side = nx * Math.cos(this.h) - nz * Math.sin(this.h); this.h += side * Math.sign(off) * Math.min(0.09, -vn * 0.022); }
  }
  private ground(dt: number, groundY: Ground) {
    const was = this.pos.y;
    const px = this.pos.x, pz = this.pos.z, base = groundY(px, pz, this.y), sx = Math.sin(this.h) * 0.8, sz = Math.cos(this.h) * 0.8, tilt = !this.air && relief(px, pz) && this.y !== 0.12 ? (groundY(px + sx, pz + sz, this.y) - groundY(px - sx, pz - sz, this.y)) / 1.6 : 0; this.grade += (THREE.MathUtils.clamp(tilt, -0.35, 0.35) - this.grade) * (1 - Math.exp(-dt * 10)); if (Math.abs(this.grade) < 0.002) this.grade = 0;
    const v = Math.abs(this.speed), ramp = rampY(this.pos.x, this.pos.z);
    if (!this.air && ramp > 0) {
      // Sube por la rampa y despega en la punta
      if (ramp < this.ramp && this.slope > 0 && v > 5.5) { this.hop = this.ramp; this.y = base; this.vy = Math.min(8, 1.4 + v * 0.36); this.ramp = this.slope = 0; }
      else { this.slope = ramp > this.ramp ? 1 : -1; this.ramp = ramp; this.y += (base + ramp - this.y) * (1 - Math.exp(-dt * 30)); }
    } else { this.ramp = this.slope = 0; this.y += (base - this.y) * (1 - Math.exp(-dt * 14)); }
    if (this.over) {
      // Volando: conserva la altura real aunque el suelo cambie de golpe
      const b = Math.max(this.roof, inCerro(px, pz) ? techoY(px, pz) : groundY(px, pz)); this.y = b; this.hop = Math.max(0, was - b); this.flyT += dt;
    }
    if (this.vy || this.hop > 0 || this.over) {
      this.hop += this.vy * dt; this.vy -= G * dt; this.airT += dt;
      if (this.hop <= 0 && this.over && (this.roof > 0.8 || enTecho(px, pz))) {
        // Rebota en el techo de la vecina y sigue cuesta abajo
        const dx = px - CERRO.x, dz = pz - CERRO.z, L = Math.hypot(dx, dz) || 1, out = (this.vel.x * dx + this.vel.y * dz) / L, k = Math.max(0, 7.5 - out); this.vel.x += (dx / L) * k; this.vel.y += (dz / L) * k; this.hop = 0.05; this.vy = 4.4; this.techos++;
      } else if (this.hop <= 0) {
        if (this.over) { this.over = false; this.flew = this.flyT; this.flyT = 0; }
        this.hop = 0; this.vy = 0; this.landed = this.airT; this.airT = 0; const full = Math.PI * 2, n = Math.round(this.spin / full);
        this.bad = this.superman > (this.ayuda ? 0.85 : 0.45) || Math.abs(this.spin - n * full) > (this.ayuda ? 1.7 : 1); this.vueltas = Math.abs(n); this.spin = 0; const f = Math.round(this.flip / full); this.bad ||= Math.abs(this.flip - f * full) > (this.ayuda ? 1.7 : 1); this.mortales = Math.abs(f); this.flip = 0;
      }
    }
    this.pos.y = this.y + this.hop;
  }

  private sync(dt: number) {
    const v = this.speed, acc = dt ? (v - this.lastV) / dt : 0, k = 1 - Math.exp(-dt * 9), down = this.fall > 0 ? Math.min(1, (2 - this.fall) * 4, this.fall * 2.2) : 0; this.lastV = v;
    this.root.position.copy(this.pos); this.root.rotation.set(-Math.atan(this.grade), this.h + this.spin, 0, 'YXZ');
    const lean = -this.steer * Math.min(1, Math.abs(v) / 8) * 0.5; this.lean.rotation.z += (lean - this.lean.rotation.z) * k; if (down) this.lean.rotation.z = this.side * 1.35 * down;
    this.pitch += (THREE.MathUtils.clamp(-acc * 0.012, -0.11, 0.09) - this.vy * 0.06 - this.pitch) * k; const tilt = this.pitch - this.wheelie + this.stoppie - this.flip, S = Math.sin(tilt), C = Math.cos(tilt), flip = this.flip > 0.02, pz = flip ? 0 : this.stoppie > 0.03 ? FRONT : REAR, py = flip ? 0.85 : R; this.lean.rotation.x = tilt;
    const lift = flip || this.wheelie + this.stoppie > 0.03 ? 1 : 0; this.lean.position.z = lift * (pz - (py * S + pz * C));
    this.lean.position.y = Math.abs(v) > 0.3 && !down ? Math.sin(this.t * 31) * 0.004 : 0; this.lean.position.y += lift * (py - (py * C - pz * S));
    this.front.rotation.y = this.steer * 0.42 * (1 - Math.min(0.75, Math.abs(v) / 20)); this.wf.rotation.x += (v * dt) / R; this.wr.rotation.x += (v * dt) / R;
    // El jinete sale volando y vuelve
    const r = this.rider.root;
    if (this.fall > 0) {
      const e = 2 - this.fall, f = Math.min(1, e / 0.75), back = THREE.MathUtils.smoothstep(e, 1.45, 2), d = this.throwD * f * (1 - back);
      this.lean.rotation.x = this.lean.position.z = 0; r.rotation.set(f < 1 ? f * Math.PI * 2 - 0.1 : THREE.MathUtils.lerp(-1.45, 0, Math.min(1, Math.max(0, (e - 1.15) / 0.3))), 0, -this.lean.rotation.z);
      const wy = f < 1 ? Math.sin(f * Math.PI) * 1.5 + 0.2 : 0.16 * (1 - back) + 0.2 * back, c = Math.cos(this.lean.rotation.z), s2 = Math.sin(this.lean.rotation.z);
      r.position.set(s2 * wy, c * wy, d - 0.12); this.rider.mode = e < 1.15 ? 'fly' : 'ride';
    } else { const q = this.superman; r.position.set(0, 0.24 + q * 0.95, -0.14 - q * 0.55); r.rotation.set(q * 1.2, 0, 0); if (this.rider.mode === 'fly') this.rider.mode = 'ride'; }
    this.bite.visible = this.rider.hand === 'eat'; this.rider.bones.spine.updateMatrixWorld(); this.rider.update(dt);
  }
  biteColor(c: string) { (this.bite.material as THREE.MeshStandardMaterial).color.set(c); }
}

/** Moto completa y quieta, en una sola pieza: para los repartidores del tránsito. */
export function stillMoto(level: number, color: string) {
  const old = { ...STYLE[level] }; Object.assign(STYLE[level], { main: color, tank: color }); const b = body(level), s = steering(level), w = wheel(level); Object.assign(STYLE[level], old);
  const at = (z: number) => { const g = w.clone(); g.translate(0, R, z); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return clean(g); };
  return { solid: mergeGeometries([b.solid, s.solid, at(FRONT), at(REAR)], false)!, lights: mergeGeometries([b.lights, s.lights], false)! };
}
