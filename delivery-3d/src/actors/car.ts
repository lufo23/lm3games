// Autos dibujados con código y choque de círculos contra cajas.
import * as THREE from 'three';
import { Builder, mergeGeometries, paint, toCreasedNormals, type Box } from '../world/builder';

export type CarType = 'hatch' | 'sedan' | 'suv' | 'van' | 'sport';

interface Spec { L: number; W: number; belt: number; H: number; hood: number; ws: [number, number]; rw: [number, number]; wheel: number; axF: number; axR: number; nose: number; tail: number }
// Medidas en metros sobre el eje del auto (+ adelante): ws = parabrisas, rw = luna trasera (abajo, arriba)
const SPEC: Record<CarType, Spec> = {
  hatch: { L: 3.7, W: 1.68, belt: 0.86, H: 1.46, hood: 0.84, ws: [0.82, 0.22], rw: [-1.72, -1.36], wheel: 0.31, axF: 1.2, axR: -1.18, nose: 0.68, tail: 0.86 },
  sedan: { L: 4.5, W: 1.78, belt: 0.88, H: 1.42, hood: 0.84, ws: [0.95, 0.25], rw: [-1.55, -0.95], wheel: 0.33, axF: 1.42, axR: -1.35, nose: 0.68, tail: 0.88 },
  suv: { L: 4.4, W: 1.88, belt: 1.04, H: 1.74, hood: 1.02, ws: [0.95, 0.4], rw: [-2.02, -1.75], wheel: 0.38, axF: 1.38, axR: -1.32, nose: 0.86, tail: 1.02 },
  van: { L: 4.9, W: 1.95, belt: 1.12, H: 2.15, hood: 1.06, ws: [1.75, 1.15], rw: [-2.38, -2.3], wheel: 0.36, axF: 1.6, axR: -1.5, nose: 0.86, tail: 1.1 },
  sport: { L: 4.4, W: 1.9, belt: 0.78, H: 1.18, hood: 0.72, ws: [0.85, -0.05], rw: [-1.75, -0.8], wheel: 0.35, axF: 1.38, axR: -1.32, nose: 0.52, tail: 0.84 },
};

const box3 = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return paint(ix(g), c); };
function ix(g: THREE.BufferGeometry) {
  if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
  return g;
}

/** Extruye un perfil lateral (x = largo, y = alto) a todo el ancho del auto. */
function slab(shape: THREE.Shape, w: number, bevel: number, deform: (v: THREE.Vector3) => void, color: string, crease = 0.6) {
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(w - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); deform(v); p.setXYZ(i, v.x, v.y, v.z); }
  g = toCreasedNormals(g, crease);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return paint(ix(g), color);
}

export interface CarGeo { paint: THREE.BufferGeometry; dark: THREE.BufferGeometry; lights: THREE.BufferGeometry; spec: Spec }

export function carGeometry(type: CarType, color: string, o: { taxi?: boolean; combi?: string; police?: boolean } = {}): CarGeo {
  const s = SPEC[type], F = s.L / 2, r = s.wheel + 0.07, lo = 0.2;
  const plan = (v: THREE.Vector3) => { v.x *= 1 - 0.11 * Math.pow(Math.min(1, Math.abs(v.z) / F), 4); };
  const lower = new THREE.Shape();
  lower.moveTo(-F + 0.08, lo + 0.12);
  lower.lineTo(s.axR - r, lo); lower.absarc(s.axR, s.wheel, r, Math.PI + 0.35, -0.35, true);
  lower.lineTo(s.axF - r, lo); lower.absarc(s.axF, s.wheel, r, Math.PI + 0.35, -0.35, true);
  lower.lineTo(F - 0.14, lo + 0.04);
  lower.quadraticCurveTo(F, lo + 0.1, F, 0.46);
  lower.quadraticCurveTo(F - 0.01, s.nose, F - 0.2, s.nose + 0.03);
  lower.quadraticCurveTo(s.ws[0] + 0.45, s.hood, s.ws[0] - 0.05, s.belt);
  lower.lineTo(s.rw[0] + 0.05, s.belt);
  lower.quadraticCurveTo(-F + 0.06, s.tail, -F + 0.03, s.tail - 0.14);
  lower.quadraticCurveTo(-F - 0.02, 0.5, -F + 0.08, lo + 0.12);
  const pt: THREE.BufferGeometry[] = [slab(lower, s.W, 0.07, plan, color)];
  const dk: THREE.BufferGeometry[] = [], li: THREE.BufferGeometry[] = [];

  // Cabina pintada, y vidrios apenas por fuera
  const cw = s.W - 0.12, taper = (v: THREE.Vector3) => { plan(v); v.x *= 1 - 0.17 * THREE.MathUtils.clamp((v.y - s.belt) / (s.H - s.belt), 0, 1); };
  const cab = new THREE.Shape();
  cab.moveTo(s.rw[0], s.belt - 0.12); cab.lineTo(s.ws[0], s.belt - 0.12); cab.lineTo(s.ws[0], s.belt);
  cab.lineTo(s.ws[1] + 0.12, s.H - 0.05); cab.quadraticCurveTo(s.ws[1], s.H, s.ws[1] - 0.25, s.H);
  cab.quadraticCurveTo((s.ws[1] + s.rw[1]) / 2, s.H + 0.035, s.rw[1] + 0.2, s.H - 0.015); cab.quadraticCurveTo(s.rw[1], s.H - 0.03, s.rw[1] - 0.06, s.H - 0.1);
  cab.lineTo(s.rw[0], s.belt); cab.closePath();
  pt.push(slab(cab, cw, 0.05, taper, o.taxi ? '#ffffff' : color));

  const GL = '#18242e', y0 = s.belt + 0.035, y1 = s.H - 0.105;
  const at = (a: [number, number], y: number) => THREE.MathUtils.lerp(a[0], a[1], (y - s.belt) / (s.H - s.belt));
  const midB = (s.ws[0] + s.rw[0]) / 2 - 0.12;
  const win = (a0: number, a1: number, b0: number, b1: number) => { const q = new THREE.Shape(); q.moveTo(a0, y0); q.lineTo(b0, y0); q.lineTo(b1, y1); q.lineTo(a1, y1); q.closePath(); dk.push(slab(q, cw + 0.024, 0, taper, GL)); };
  const f0 = at(s.ws, y0) - 0.14, f1 = at(s.ws, y1) - 0.12, b0 = at(s.rw, y0) + 0.17, b1 = at(s.rw, y1) + 0.15;
  if (type === 'van') win(midB + 0.9, midB + 0.9, f0, f1);
  else { win(midB + 0.05, midB + 0.05, f0, f1); win(b0, b1, midB - 0.05, midB - 0.05); }
  const pane = (a: [number, number], dir: number) => {
    const za = at(a, y0), zb = at(a, y1 + 0.02) , len = Math.hypot(zb - za, y1 - y0), nx = (dir * (y1 - y0)) / len, ny = (dir * -(zb - za)) / len;
    const q = new THREE.Shape(); const e = 0.022;
    q.moveTo(za + nx * e, y0 + ny * e); q.lineTo(zb + nx * e, y1 + ny * e); q.lineTo(zb - nx * 0.05, y1 - ny * 0.05); q.lineTo(za - nx * 0.05, y0 - ny * 0.05); q.closePath();
    dk.push(slab(q, cw - 0.15, 0, taper, GL));
  };
  pane([s.ws[0], s.ws[1] + 0.1], 1); pane([s.rw[0], s.rw[1] - 0.06], -1);

  // Parachoques, parrilla, placa, espejos, manijas
  const w = s.W * 0.9;
  dk.push(box3(w * 0.96, 0.15, 0.12, 0, 0.36, F - 0.02, '#24272b'), box3(w * 0.96, 0.15, 0.12, 0, 0.4, -F + 0.03, '#24272b'));
  dk.push(box3(w * 0.5, 0.1, 0.05, 0, s.nose - 0.11, F - 0.03, '#15171a'));
  dk.push(box3(0.42, 0.11, 0.02, 0, 0.39, F + 0.05, '#f4f2e6'), box3(0.42, 0.11, 0.02, 0, 0.56, -F - 0.01, '#f4f2e6'));
  dk.push(box3(s.W - 0.2, 0.1, s.axF - s.axR, 0, 0.22, (s.axF + s.axR) / 2, '#191b1e'));
  for (const k of [1, -1]) {
    pt.push(box3(0.2, 0.12, 0.09, k * (s.W / 2 + 0.05), s.belt + 0.09, s.ws[0] - 0.32, color));
    for (const z of [midB + 0.18, midB - 0.95]) if (type !== 'sport' || z > midB) dk.push(box3(0.03, 0.03, 0.15, k * (s.W / 2 + 0.002), s.belt - 0.13, z, '#c9ccd0'));
    dk.push(box3(0.012, s.belt - 0.38, 0.014, k * (s.W / 2 + 0.001), (s.belt + 0.3) / 2, midB, '#22252a'));
    if (type !== 'sport' && type !== 'van') dk.push(box3(0.012, s.belt - 0.38, 0.014, k * (s.W / 2 + 0.001), (s.belt + 0.3) / 2, s.ws[0] - 0.22, '#22252a'));
    li.push(box3(0.34, 0.15, 0.07, k * (w / 2 - 0.21), s.nose - 0.09, F - 0.055, '#fff6da'));
    li.push(box3(0.28, 0.14, 0.05, k * (w / 2 - 0.17), s.tail - 0.17, -F + 0.02, '#d8202a'));
    li.push(box3(0.1, 0.07, 0.06, k * (w / 2 - 0.06), 0.5, F - 0.06, '#ff9d2e'));
  }
  if (o.taxi) { li.push(box3(0.62, 0.17, 0.22, 0, s.H + 0.1, -0.35, '#ffe16a')); for (let i = -8; i < 8; i++) for (const k of [1, -1]) dk.push(box3(0.01, 0.08, 0.1, k * (s.W / 2 + 0.003), 0.62 + (i & 1) * 0.08, i * 0.1 - 0.1, '#1c1c1c')); }
  // Combi: franjas de colores, letrero en el techo y parachoques cromado
  if (o.combi) {
    for (const k of [1, -1]) { pt.push(box3(0.014, 0.2, 3.9, k * (s.W / 2 + 0.004), 0.82, 0, o.combi), box3(0.014, 0.08, 3.9, k * (s.W / 2 + 0.004), 0.64, 0, '#ffd23f')); }
    pt.push(box3(1.3, 0.24, 0.1, 0, s.H + 0.12, 0.7, o.combi), box3(1.1, 0.07, 0.02, 0, s.H + 0.17, 0.76, '#ffffff'), box3(0.7, 0.05, 0.02, 0, s.H + 0.06, 0.76, '#ffd23f'));
    dk.push(box3(1.7, 0.1, 0.1, 0, 0.32, F + 0.05, '#c9ccd0'), box3(1.3, 0.12, 1.6, 0, s.H + 0.06, -1.0, '#3a3f46'), box3(0.6, 0.3, 0.5, -0.2, s.H + 0.24, -1.2, '#8a5a35'), box3(0.5, 0.24, 0.6, 0.35, s.H + 0.22, -0.8, '#3f7f8c'));
  }
  if (o.police) {
    for (const k of [1, -1]) { pt.push(box3(0.014, 0.26, 3.4, k * (s.W / 2 + 0.004), 0.72, 0, '#1f7a4a')); li.push(box3(0.42, 0.14, 0.24, k * 0.26, s.H + 0.1, -0.35, k > 0 ? '#ff2b2b' : '#2b62ff')); }
    dk.push(box3(1.1, 0.05, 0.3, 0, s.H + 0.02, -0.35, '#17191c'));
  }
  if (type === 'sport') { dk.push(box3(1.5, 0.05, 0.3, 0, s.tail + 0.24, -F + 0.22, '#17191c')); for (const k of [1, -1]) dk.push(box3(0.05, 0.22, 0.14, k * 0.55, s.tail + 0.11, -F + 0.25, '#17191c')); }
  return { paint: mergeGeometries(pt, false)!, dark: mergeGeometries(dk, false)!, lights: mergeGeometries(li, false)!, spec: s };
}

export function wheelGeometry(rad: number, rim = '#c8ccd2') {
  const parts = [
    paint(ix(new THREE.CylinderGeometry(rad, rad, 0.21, 22)), '#1b1c1f'),
    paint(ix(new THREE.CylinderGeometry(rad * 0.66, rad * 0.66, 0.222, 18)), '#4b4f56'),
    paint(ix(new THREE.CylinderGeometry(rad * 0.18, rad * 0.18, 0.24, 10)), rim),
  ];
  for (let i = 0; i < 5; i++) { const g = new THREE.BoxGeometry(rad * 0.2, 0.232, rad * 0.62); g.translate(0, 0, rad * 0.33); g.rotateY((i * Math.PI * 2) / 5); parts.push(paint(ix(g), rim)); }
  const g = mergeGeometries(parts, false)!;
  g.rotateZ(Math.PI / 2);
  return g;
}

/** Auto estacionado como parte fija del barrio. */
export function parkedCar(b: Builder, x: number, z: number, ry: number, type: CarType, color: string, y = -0.12) {
  const g = carGeometry(type, color);
  b.at(x, z, ry, () => {
    b.add(g.paint, color, 0, 0, 0, { mat: 'gloss' }); b.add(g.dark, color, 0, 0, 0, { mat: 'gloss' }); b.add(g.lights, color, 0, 0, 0, { mat: 'gloss' });
    for (const zz of [g.spec.axF, g.spec.axR]) for (const s of [1, -1]) b.add(wheelGeometry(g.spec.wheel), 0, s * (g.spec.W / 2 - 0.1), g.spec.wheel, zz, { mat: 'gloss' });
    b.block(g.spec.W, 1.3, g.spec.L, 0, 0, 0, false);
  }, y);
}

export const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xcccccc });

export function circleBox(x: number, z: number, r: number, b: Box): { nx: number; nz: number; d: number } | null {
  if (x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) return null;
  const px = Math.max(b.x0, Math.min(x, b.x1)), pz = Math.max(b.z0, Math.min(z, b.z1));
  let dx = x - px, dz = z - pz;
  const q = Math.hypot(dx, dz);
  if (q > 1e-5) { if (q >= r) return null; return { nx: dx / q, nz: dz / q, d: r - q }; }
  // El centro quedó adentro: salir por el lado más cercano
  const m = [x - b.x0, b.x1 - x, z - b.z0, b.z1 - z], i = m.indexOf(Math.min(...m));
  dx = i === 0 ? -1 : i === 1 ? 1 : 0; dz = i === 2 ? -1 : i === 3 ? 1 : 0;
  return { nx: dx, nz: dz, d: m[i] + r };
}
