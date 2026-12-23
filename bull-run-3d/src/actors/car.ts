// Autos dibujados con código y física de manejo tipo arcade.
import * as THREE from 'three';
import { Builder, mergeGeometries, paint, toCreasedNormals, type Box } from '../world/builder';
import { mats } from '../world/materials';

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

export function carGeometry(type: CarType, color: string, o: { taxi?: boolean; old?: boolean } = {}): CarGeo {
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
  if (o.old) {
    // Auto de segunda: capó de otro color, óxido y maletas en el techo
    pt.push(box3(0.02, 0.24, 0.7, s.W / 2 - 0.005, 0.62, -0.05, '#b9b2a4'));
    dk.push(box3(0.015, 0.09, 0.34, s.W / 2 + 0.004, 0.36, 0.45, '#7a4326'), box3(0.015, 0.07, 0.22, -s.W / 2 - 0.004, 0.35, -0.4, '#7a4326'));
    for (const z of [-0.75, -0.15]) dk.push(box3(1.16, 0.04, 0.05, 0, s.H + 0.08, z, '#2b2d31'));
    dk.push(box3(0.72, 0.24, 0.48, -0.08, s.H + 0.22, -0.45, '#8a5a35'), box3(0.74, 0.03, 0.06, -0.08, s.H + 0.23, -0.2, '#d2a765'));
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

export interface CarInput { gas: number; steer: number; brake: boolean }

/** Auto del jugador. */
export class PlayerCar {
  root = new THREE.Group();
  private tilt = new THREE.Group();
  private wheels: { spin: THREE.Object3D; steer: THREE.Group }[] = [];
  pos = new THREE.Vector3();
  vel = new THREE.Vector2(); // x, z
  h = 0; // rumbo
  steer = 0;
  slip = 0;
  impact = 0;
  private spec: Spec;
  private y = 0;
  private lastV = 0;
  maxSpeed = 18;

  acc = 8.2; grip = 7.5; stop = 19;

  constructor(type: CarType, color: string, old: boolean) { this.spec = SPEC[type]; this.root.add(this.tilt); this.dress(type, color, old); }

  /** Cambia de modelo o color sin mover el auto de su sitio. */
  dress(type: CarType, color: string, old: boolean) {
    for (const o of [...this.tilt.children, ...this.wheels.map((w) => w.spin)]) (o as THREE.Mesh).geometry.dispose();
    this.tilt.clear(); this.wheels.forEach((w) => this.root.remove(w.steer)); this.wheels = [];
    const g = carGeometry(type, color, { old });
    this.spec = g.spec;
    for (const [geo, m] of [[g.paint, mats.gloss], [g.dark, mats.gloss], [g.lights, lightMat]] as const) {
      const me = new THREE.Mesh(geo, m); me.castShadow = m !== lightMat; me.receiveShadow = true; this.tilt.add(me);
    }
    const wg = wheelGeometry(g.spec.wheel, old ? '#9a8f80' : '#d5d9de');
    for (const z of [g.spec.axF, g.spec.axR]) for (const s of [1, -1]) {
      const st = new THREE.Group(); st.position.set(s * (g.spec.W / 2 - 0.1), g.spec.wheel, z);
      const w = new THREE.Mesh(wg, mats.gloss); w.castShadow = true; st.add(w); this.root.add(st);
      this.wheels.push({ spin: w, steer: st });
    }
  }

  get speed() { return this.vel.x * Math.sin(this.h) + this.vel.y * Math.cos(this.h); }

  place(x: number, z: number, h: number, y: number) { this.pos.set(x, y, z); this.y = y; this.h = h; this.vel.set(0, 0); this.steer = 0; this.sync(0); }

  update(dt: number, inp: CarInput, boxes: Box[], groundY: (x: number, z: number) => number) {
    const fx = Math.sin(this.h), fz = Math.cos(this.h);
    let v = this.speed, lat = this.vel.x * fz - this.vel.y * fx; // lat: hacia la izquierda del auto
    if (inp.gas > 0) v += (v < 0 ? this.stop : this.acc * (1 - Math.max(0, v) / this.maxSpeed)) * inp.gas * dt;
    else if (inp.gas < 0) v += (v > 0.3 ? -this.stop : v > -6.5 ? -6 : 0) * dt;
    else v -= Math.sign(v) * Math.min(Math.abs(v), 3.2 * dt);
    if (inp.brake) v -= Math.sign(v) * Math.min(Math.abs(v), 9 * dt);
    const lim = THREE.MathUtils.lerp(0.66, 0.15 + this.grip * 0.006, Math.min(1, Math.abs(v) / 18));
    // Entra suave en la curva y endereza rápido al soltar
    this.steer += (inp.steer * lim - this.steer) * (1 - Math.exp(-dt * (inp.steer ? 7 : 15)));
    const yaw = (v * Math.tan(this.steer)) / 2.5 * (inp.brake && Math.abs(v) > 5 ? 1.7 : 1);
    this.h += yaw * dt;
    lat *= Math.exp(-dt * (inp.brake ? 1.8 : this.grip));
    // La velocidad conserva su dirección y las llantas la van girando: así derrapa.
    const nfx = Math.sin(this.h), nfz = Math.cos(this.h);
    const wx = fx * v + fz * lat, wz = fz * v - fx * lat;
    const nv = wx * nfx + wz * nfz; let nl = wx * nfz - wz * nfx;
    nl *= Math.exp(-dt * (inp.brake ? 1.8 : this.grip));
    const keep = Math.sign(nv || 1) * Math.min(Math.abs(v), Math.hypot(nv, nl * 0.6));
    this.vel.set(nfx * keep + nfz * nl, nfz * keep - nfx * nl);
    this.slip = Math.abs(nl);
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.y * dt;
    this.impact = 0;
    for (const off of [1.2, 0, -1.2]) {
      const cx = this.pos.x + nfx * off, cz = this.pos.z + nfz * off;
      for (const b of boxes) {
        if (b.y1 < 0.25 || b.y0 > 1.2) continue;
        const hit = circleBox(cx, cz, 0.88, b);
        if (hit) this.bounce(hit.nx, hit.nz, hit.d, off);
      }
    }
    const gy = groundY(this.pos.x, this.pos.z);
    this.y += (gy - this.y) * (1 - Math.exp(-dt * 14));
    this.pos.y = this.y;
    this.sync(dt);
  }

  bounce(nx: number, nz: number, d: number, off: number) {
    this.pos.x += nx * d; this.pos.z += nz * d;
    const vn = this.vel.x * nx + this.vel.y * nz;
    if (vn < 0) {
      this.impact = Math.max(this.impact, -vn);
      // Resbala por la pared en vez de rebotar y quedarse trabado
      this.vel.x -= nx * vn * 1.08; this.vel.y -= nz * vn * 1.08;
      this.vel.multiplyScalar(0.985);
      const side = nx * Math.cos(this.h) - nz * Math.sin(this.h);
      this.h += side * Math.sign(off) * Math.min(0.05, -vn * 0.007);
    }
  }

  get drifting() { return this.slip > 1.5 && Math.abs(this.speed) > 3; }

  private sync(dt: number) {
    const v = this.speed, acc = dt ? (v - this.lastV) / dt : 0;
    this.lastV = v;
    this.root.position.copy(this.pos); this.root.rotation.y = this.h;
    const k = 1 - Math.exp(-dt * 7);
    this.tilt.rotation.x += (THREE.MathUtils.clamp(-acc * 0.0045, -0.05, 0.05) - this.tilt.rotation.x) * k;
    this.tilt.rotation.z += (THREE.MathUtils.clamp(this.steer * v * 0.028, -0.08, 0.08) - this.tilt.rotation.z) * k;
    this.tilt.position.y = Math.abs(v) > 0.5 ? Math.sin(performance.now() * 0.03) * 0.004 : 0;
    this.wheels.forEach((w, i) => { w.spin.rotation.x += (v * dt) / this.spec.wheel; if (i < 2) w.steer.rotation.y = this.steer; });
  }
}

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
