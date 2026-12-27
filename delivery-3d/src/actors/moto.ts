// La moto: tres modelos dibujados con código, manejo arcade, saltos y caídas de caricatura.
import * as THREE from 'three';
import { mergeGeometries, paint, type Box } from '../world/builder';
import { canvasTex, mats } from '../world/materials';
import { circleBox, lightMat } from './car';
import { cerroWall, rampY, relief, CERRO, enTecho, inCerro, techoY } from '../world/grid';
import { costaWall } from '../world/costa';
import { BRAND, drawLogo } from '../brand';
import { Character, type Look } from './character';

export const R = 0.31; // radio de la llanta
const FRONT = 0.68, REAR = -0.62;

const clean = (g: THREE.BufferGeometry) => { if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.clearGroups(); return g; };
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return clean(paint(g, c)); };
const blob = (rx: number, ry: number, rz: number, x: number, y: number, z: number, c: string, tilt = 0) => { const g = new THREE.SphereGeometry(1, 18, 12); g.scale(rx, ry, rz); if (tilt) g.rotateX(tilt); g.translate(x, y, z); return clean(paint(g, c)); };
const tube = (pts: [number, number, number][], r: number, c: string) => clean(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 14, r, 8), c));
const drum = (r: number, w: number, x: number, y: number, z: number, c: string) => { const g = new THREE.CylinderGeometry(r, r, w, 16); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return clean(paint(g, c)); };

interface Style { main: string; tank: string; trim: string; seat: string; metal: string }
const STYLE: Style[] = [
  { main: '#a8553c', tank: '#7f8f86', trim: '#6d6357', seat: '#6a4a35', metal: '#8d8274' },
  { main: '#2487d8', tank: '#2487d8', trim: '#ffffff', seat: '#22252c', metal: '#c9ced4' },
  { main: '#17181f', tank: '#17181f', trim: '#d6ff3f', seat: '#17181f', metal: '#e2e5ea' },
];

function wheel(level: number) {
  const s = STYLE[level], parts = [clean(paint(new THREE.TorusGeometry(R - 0.06, 0.062, 10, 26), '#1a1b1e')), clean(paint(new THREE.TorusGeometry(R - 0.12, 0.018, 6, 22), level === 2 ? s.trim : s.metal))];
  const n = level === 2 ? 5 : 9;
  for (let i = 0; i < n; i++) { const g = new THREE.BoxGeometry(level === 2 ? 0.045 : 0.012, (R - 0.12) * 2, 0.02); g.rotateZ((i / n) * Math.PI); parts.push(clean(paint(g, s.metal))); }
  const g = mergeGeometries(parts, false)!; g.rotateY(Math.PI / 2); g.deleteAttribute('uv');
  const hub = drum(0.05, 0.13, 0, 0, 0, s.metal); hub.deleteAttribute('uv');
  return mergeGeometries([g, hub], false)!;
}

function body(level: number) {
  const s = STYLE[level], p: THREE.BufferGeometry[] = [], li: THREE.BufferGeometry[] = [];
  // Chasis y motor
  p.push(tube([[0, 0.8, 0.42], [0, 0.5, 0.3], [0, 0.3, 0.05], [0, 0.32, -0.3]], 0.028, '#2a2c31'), tube([[0, 0.78, 0.38], [0, 0.72, 0], [0, 0.68, -0.5]], 0.028, '#2a2c31'));
  p.push(box(0.2, 0.2, 0.3, 0, 0.36, 0.08, '#4a4d54'), drum(0.1, 0.27, 0, 0.36, -0.02, s.metal), box(0.17, 0.2, 0.17, 0, 0.54, 0.16, '#6a6e76', 0.3));
  for (let i = 0; i < 4; i++) p.push(box(0.2, 0.014, 0.2, 0, 0.47 + i * 0.045, 0.16, '#33363c', 0.3));
  for (const k of [1, -1]) p.push(tube([[k * 0.09, 0.34, -0.1], [k * 0.09, R, REAR]], 0.025, s.metal), tube([[k * 0.11, 0.62, -0.42], [k * 0.11, 0.36, REAR + 0.03]], 0.032, k > 0 ? '#c23b2e' : '#c23b2e'), drum(0.018, 0.34, 0, 0.3, 0, '#2a2c31'));
  // Escape
  p.push(tube([[0.12, 0.45, 0.24], [0.15, 0.24, 0.16], [0.16, 0.24, -0.2], [0.17, 0.34, -0.7]], 0.032, level ? '#b9bec5' : '#7a4a2e'), tube([[0.17, 0.27, -0.28], [0.18, 0.36, -0.82]], 0.052, level ? s.metal : '#8a6a4e'));
  // Tanque, asiento, tapas y guardabarros
  if (level === 2) {
    p.push(blob(0.16, 0.15, 0.3, 0, 0.84, 0.2, s.tank, 0.14), blob(0.165, 0.2, 0.32, 0, 0.6, 0.24, s.main, -0.3), box(0.335, 0.035, 0.34, 0, 0.66, 0.24, s.trim, -0.3), box(0.2, 0.08, 0.42, 0, 0.82, -0.2, s.seat, 0.02), blob(0.12, 0.08, 0.28, 0, 0.88, -0.56, s.main, 0.3), box(0.245, 0.03, 0.3, 0, 0.88, -0.56, s.trim, 0.3));
  } else {
    p.push(blob(0.145, 0.125, 0.25, 0, 0.8, 0.2, s.tank, 0.08), box(0.295, 0.035, 0.26, 0, 0.8, 0.2, s.trim, 0.08), box(0.23, 0.09, 0.66, 0, 0.8, -0.34, s.seat), blob(0.12, 0.05, 0.34, 0, 0.84, -0.34, s.seat));
    for (const k of [1, -1]) p.push(blob(0.035, 0.11, 0.17, k * 0.1, 0.6, -0.24, s.main));
    p.push(tube([[0.12, 0.8, -0.62], [0.12, 0.82, -0.88], [-0.12, 0.82, -0.88], [-0.12, 0.8, -0.62]], 0.014, s.metal));
  }
  const arc = new THREE.TorusGeometry(R + 0.045, 0.055, 6, 14, 2.1); arc.scale(1, 1, 1.25); arc.rotateY(-Math.PI / 2); arc.rotateX(level ? -0.2 : -0.35); arc.translate(0, R, REAR); p.push(clean(paint(arc, level ? s.main : '#c9b27a')));
  p.push(box(0.17, 0.12, 0.015, 0, 0.56, -0.98, '#f4f2e6', 0.2), box(0.03, 0.2, 0.1, 0, 0.64, -0.93, '#2a2c31', 0.3));
  li.push(box(0.15, 0.07, 0.05, 0, 0.75, -0.91, '#ff2030'));
  for (const k of [1, -1]) li.push(box(0.05, 0.045, 0.045, k * 0.13, 0.72, -0.88, '#ff9d2e'));
  if (!level) {
    // Óxido, cinta plateada, asiento parchado y un tenedor sosteniendo la tapa
    p.push(blob(0.05, 0.035, 0.07, 0.115, 0.84, 0.25, '#7a4326'), blob(0.03, 0.03, 0.05, -0.12, 0.78, 0.13, '#7a4326'), box(0.245, 0.02, 0.09, 0, 0.885, -0.2, '#c7ccd1'), box(0.245, 0.02, 0.07, 0, 0.885, -0.48, '#c7ccd1', 0.2), box(0.008, 0.06, 0.2, 0.142, 0.6, -0.24, '#c7ccd1', 0.7), box(0.004, 0.02, 0.22, 0.15, 0.52, -0.1, '#e9ecef', 0.5));
  }
  return { solid: mergeGeometries(p, false)!, lights: mergeGeometries(li, false)! };
}

/** Lo que gira con el timón: horquilla, faro, manubrio y espejos. Origen en el eje de dirección. */
function steering(level: number) {
  const s = STYLE[level], p: THREE.BufferGeometry[] = [], li: THREE.BufferGeometry[] = [];
  for (const k of [1, -1]) {
    p.push(tube([[k * 0.09, 0.95, 0.4], [k * 0.09, R, FRONT]], 0.024, s.metal), tube([[0, 0.97, 0.4], [k * 0.18, 1.02, 0.37], [k * 0.33, 1.0, 0.27]], 0.016, '#2a2c31'), drum(0.024, 0.12, k * 0.33, 0.995, 0.265, level === 2 ? s.trim : '#1a1b1e'));
    if (level || k > 0) p.push(tube([[k * 0.22, 1.02, 0.35], [k * 0.27, 1.16, 0.37]], 0.008, '#2a2c31'), blob(0.065, 0.045, 0.012, k * 0.28, 1.19, 0.37, '#9fc3d6'));
    li.push(box(0.05, 0.045, 0.045, k * 0.15, 0.86, 0.5, '#ff9d2e'));
  }
  const f = new THREE.TorusGeometry(R + 0.04, 0.05, 6, 12, 1.7); f.scale(1, 1, 1.2); f.rotateY(-Math.PI / 2); f.rotateX(0.55); f.translate(0, R, FRONT); p.push(clean(paint(f, level ? s.main : '#6d8a94')));
  if (level === 2) { p.push(blob(0.16, 0.17, 0.15, 0, 0.92, 0.48, s.main, -0.4), box(0.2, 0.2, 0.015, 0, 1.1, 0.46, '#2c3a48', -0.6)); li.push(box(0.11, 0.05, 0.04, 0.075, 0.9, 0.615, '#fffbe0'), box(0.11, 0.05, 0.04, -0.075, 0.9, 0.615, '#fffbe0')); }
  else { p.push(blob(0.1, 0.1, 0.09, 0, 0.9, 0.5, s.main)); li.push(blob(0.082, 0.082, 0.05, 0, 0.9, 0.555, '#fff6c8')); }
  return { solid: mergeGeometries(p, false)!, lights: mergeGeometries(li, false)! };
}

const logo = canvasTex(320, 256, drawLogo, false);
const logoMat = new THREE.MeshStandardMaterial({ map: logo, roughness: 0.7 });

function bagMesh(level: number) {
  const g = new THREE.Group(), w = [0.46, 0.5, 0.56][level], h = [0.44, 0.5, 0.58][level], d = [0.38, 0.42, 0.46][level], c = [BRAND.worn, BRAND.main, BRAND.main][level];
  const p = [box(w, h, d, 0, 0, 0, c), box(w + 0.02, 0.05, d + 0.02, 0, h / 2 - 0.06, 0, level ? BRAND.edge : '#5d4a55')];
  if (!level) p.push(box(w + 0.012, 0.055, d * 0.5, 0, -0.18, -d * 0.26, '#c7ccd1'), box(0.045, h * 0.8, 0.012, -w * 0.45, 0, -d / 2 - 0.006, '#c7ccd1'), box(0.13, 0.1, 0.014, w * 0.34, h * 0.24, -d / 2 - 0.004, '#c99a62'), box(w * 0.9, 0.02, d * 0.9, 0.02, h / 2 + 0.02, 0.01, BRAND.worn, 0.1));
  if (level === 2) p.push(box(w + 0.015, 0.03, d + 0.015, 0, -h / 2 + 0.07, 0, '#f4f4f4'));
  const m = new THREE.Mesh(mergeGeometries(p, false)!, mats.matte); m.castShadow = true; g.add(m);
  const l = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, h * 0.76), logoMat); l.position.set(0, -0.03, -d / 2 - (level ? 0.004 : 0.002)); l.rotation.y = Math.PI; g.add(l);
  if (level === 2) { const n = new THREE.Mesh(mergeGeometries([box(w * 0.94, 0.025, 0.01, 0, h * 0.4, -d / 2 - 0.012, '#d6ff3f'), box(w * 0.94, 0.025, 0.01, 0, -h * 0.44, -d / 2 - 0.012, '#d6ff3f')], false)!, mats.neon); g.add(n); }
  g.position.set(0, 0.3, -0.15 - d / 2); if (!level) g.rotation.z = 0.06;
  return g;
}

export const HERO: Look = { body: 'm', skin: '#c98f63', hair: '#1f1612', hairStyle: 0, shirt: BRAND.main, pants: '#33415e', shoes: '#f2f2f2' };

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
    const hp = [clean(paint(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), '#d6ff3f')), box(0.24, 0.018, 0.1, 0, 0.012, 0.19, '#2a0a3a', 0.2), box(0.07, 0.02, 0.3, 0, 0.196, -0.01, BRAND.main)];
    const hel = new THREE.Mesh(mergeGeometries(hp, false)!, mats.gloss); hel.position.set(0, 0.245, -0.012); hel.scale.set(1, 1.05, 1.06); hel.castShadow = true; this.rider.bones.head.add(hel);
    this.bite = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: '#e8a53a', roughness: 0.6 })); this.bite.position.set(-0.015, -0.29, 0.03); this.bite.visible = false; this.rider.bones.foreR.add(this.bite);
    this.dress(0, 0);
  }

  dress(moto: number, bag: number) {
    for (const g of [this.lean, this.front]) for (const o of [...g.children]) if (o.userData.skin) { (o as THREE.Mesh).geometry.dispose(); g.remove(o); }
    const b = body(moto), s = steering(moto), put = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material) => { const me = new THREE.Mesh(geo, m); me.userData.skin = true; me.castShadow = m !== lightMat; me.receiveShadow = true; g.add(me); };
    put(this.lean, b.solid, mats.gloss); put(this.lean, b.lights, lightMat);
    this.front.position.set(0, 0, 0.4); for (const g of [s.solid, s.lights]) g.translate(0, 0, -0.4); put(this.front, s.solid, mats.gloss); put(this.front, s.lights, lightMat);
    const w = wheel(moto); this.wf.geometry.dispose(); this.wr.geometry.dispose(); this.wf.geometry = w; this.wr.geometry = w.clone();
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
