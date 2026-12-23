// Vida del barrio: tránsito que respeta semáforos, peatones y objetos que salen volando.
import * as THREE from 'three';
import { mergeGeometries, paint, rng, type Box } from '../world/builder';
import { canvasTex, mats, signTex } from '../world/materials';
import { coOf, type Clue } from '../game/market';
import { ROADS, signalFor, groundY } from '../world/city';
import { carGeometry, lightMat, wheelGeometry, type CarType } from './car';
import { Character, randomLook } from './character';

interface Seg { p: [number, number][]; len: number; dir: number; to: [number, number]; stop: boolean; ns: boolean }
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // sur, este, norte, oeste
const ok = (i: number, j: number) => i >= 0 && i < 4 && j >= 0 && j < 4;

function straight(i: number, j: number, d: number): Seg {
  const [dx, dz] = DIRS[d], x = ROADS[i], z = ROADS[j], rx = -dz * 3, rz = dx * 3; // derecha del sentido de marcha
  const a: [number, number] = [x + dx * 9 + rx, z + dz * 9 + rz], b: [number, number] = [x + dx * 55 + rx, z + dz * 55 + rz];
  const ni = i + dx, nj = j + dz;
  return { p: [a, b], len: 46, dir: d, to: [ni, nj], stop: ni > 0 && ni < 3 && nj > 0 && nj < 3, ns: dz !== 0 };
}
function turn(from: Seg, d: number): Seg {
  const next = straight(from.to[0], from.to[1], d), a = from.p[from.p.length - 1], b = next.p[0], [dx] = DIRS[from.dir];
  const c: [number, number] = d === from.dir ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : dx !== 0 ? [b[0], a[1]] : [a[0], b[1]];
  const p: [number, number][] = []; let len = 0;
  for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t; p.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); if (i) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); }
  return { p, len, dir: d, to: from.to, stop: false, ns: false };
}

export interface TCar { x: number; z: number; h: number; v: number; seg: Seg; s: number; stuck: number; ghost: number; honk: number; mesh: THREE.Group; turning: boolean; cruise: number; L: number }

export class Traffic {
  cars: TCar[] = [];
  group = new THREE.Group();
  private r = rng(9);

  constructor(n: number) {
    const kinds: [CarType, string, boolean][] = [['sedan', '#ffd23f', true], ['suv', '#2f6fb0', false], ['hatch', '#ffffff', false], ['van', '#e9ecef', false], ['sedan', '#c8402f', false], ['hatch', '#3aa676', false], ['suv', '#3a3f46', false], ['sedan', '#ffd23f', true], ['sport', '#ff8a2b', false], ['sedan', '#8fb7c9', false]];
    const used = new Set<string>();
    for (let i = 0; i < n; i++) {
      const [t, c, taxi] = kinds[i % kinds.length], g = carGeometry(t, c, { taxi }), m = new THREE.Group();
      const wg = wheelGeometry(g.spec.wheel), ws = [g.spec.axF, g.spec.axR].flatMap((z) => [1, -1].map((s) => { const w = wg.clone(); w.translate(s * (g.spec.W / 2 - 0.1), g.spec.wheel, z); return w; }));
      const body = new THREE.Mesh(mergeGeometries([g.paint, g.dark, ...ws].map(norm), false)!, mats.gloss); body.castShadow = body.receiveShadow = true;
      m.add(body, new THREE.Mesh(g.lights, lightMat)); this.group.add(m);
      let a = 0, b = 0, d = 0, key = '';
      do { a = Math.floor(this.r() * 4); b = Math.floor(this.r() * 4); d = Math.floor(this.r() * 4); key = [a, b, d].join(); } while (!ok(a + DIRS[d][0], b + DIRS[d][1]) || used.has(key) || (a <= 1 && b <= 1 && ROADS[b] === -32));
      used.add(key);
      this.cars.push({ x: 0, z: 0, h: 0, v: 6, seg: straight(a, b, d), s: this.r() * 30, stuck: 0, ghost: 0, honk: 0, mesh: m, turning: false, cruise: 8 + this.r() * 3, L: g.spec.L });
    }
    this.cars.forEach((c) => this.place(c));
  }

  private place(c: TCar) {
    let s = c.s; const p = c.seg.p;
    for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s <= l || i === p.length - 1) { const t = s / l; c.x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t; c.z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t; const h = Math.atan2(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); c.h += Math.atan2(Math.sin(h - c.h), Math.cos(h - c.h)) * (c.turning ? 0.25 : 0.4); break; } s -= l; }
    c.mesh.position.set(c.x, -0.12, c.z); c.mesh.rotation.y = c.h;
  }

  /** obst: jugador y su auto. */
  update(dt: number, clock: number, obst: { x: number; z: number; r: number }[], onHonk: (c: TCar) => void) {
    for (const c of this.cars) {
      let target = c.turning ? 5.5 : c.cruise; const left = c.seg.len - c.s, fx = Math.sin(c.h), fz = Math.cos(c.h);
      if (c.seg.stop && signalFor(c.seg.ns, clock) !== 2 && left < 16 && left > 0.3) target = Math.min(target, Math.max(0, (left - 1) * 0.9));
      else if (!c.turning && left < 10) target = Math.min(target, 6.5);
      let blocked = false;
      const see = (x: number, z: number, rad: number, mine: boolean) => { const dx = x - c.x, dz = z - c.z, f = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx); if (f > 0 && f < 6.5 + c.v * 0.9 + rad && l < 1.1 + rad) { target = Math.min(target, Math.max(0, (f - 3.4 - rad) * 1.1)); if (f < 5.5 + rad) { blocked = true; if (mine && c.v < 1) { c.honk += dt; if (c.honk > 2.2) { c.honk = -3; onHonk(c); } } } } };
      if (c.ghost <= 0) for (const o of this.cars) if (o !== c) see(o.x, o.z, 0.9, false);
      for (const o of obst) see(o.x, o.z, o.r, true);
      c.stuck = blocked && c.v < 0.3 ? c.stuck + dt : 0; c.ghost -= dt; if (c.stuck > 7) { c.ghost = 2.5; c.stuck = 0; }
      c.v += THREE.MathUtils.clamp(target - c.v, -16 * dt, 5 * dt); if (c.v < 0.02) c.v = 0;
      c.s += c.v * dt;
      if (c.s >= c.seg.len) {
        c.s -= c.seg.len;
        if (c.turning) { c.seg = straight(c.seg.to[0], c.seg.to[1], c.seg.dir); c.turning = false; }
        else { const opts = [0, 1, 2, 3].filter((d) => (d + 2) % 4 !== c.seg.dir && ok(c.seg.to[0] + DIRS[d][0], c.seg.to[1] + DIRS[d][1])); c.seg = turn(c.seg, opts[Math.floor(this.r() * opts.length)]); c.turning = true; }
      }
      this.place(c);
    }
  }
}
const norm = (g: THREE.BufferGeometry) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.clearGroups(); return g; };

interface Ped { c: Character; bx: number; bz: number; s: number; dir: number; v: number; dodge: number; off: number; wait: number }

export class Peds {
  list: Ped[] = [];
  group = new THREE.Group();
  constructor(n: number) {
    const r = rng(31);
    for (let i = 0; i < n; i++) {
      const c = new Character(randomLook(r), 0.95 + r() * 0.1); this.group.add(c.root);
      this.list.push({ c, bx: [-64, 0, 64][i % 3], bz: [-64, 0, 64][Math.floor(i / 3) % 3], s: r() * 188, dir: r() < 0.5 ? 1 : -1, v: 1.15 + r() * 0.5, dodge: 0, off: 0, wait: 0 });
    }
  }
  update(dt: number, car: { x: number; z: number; vx: number; vz: number }, px: number, pz: number, yell: () => void) {
    const H = 23.5, side = H * 2;
    for (const p of this.list) {
      const at = (s: number) => { s = ((s % (side * 4)) + side * 4) % (side * 4); const k = Math.floor(s / side), t = s - k * side - H, o = H - p.off; return k === 0 ? [t, o] : k === 1 ? [o, -t] : k === 2 ? [-t, -o] : [-o, t]; };
      const [ax, az] = at(p.s), x = p.bx + ax, z = p.bz + az, dx = x - car.x, dz = z - car.z, d = Math.hypot(dx, dz), sp = Math.hypot(car.vx, car.vz);
      if (p.dodge <= 0 && sp > 3 && d < 3 + sp * 0.45 && (dx * car.vx + dz * car.vz) / (d * sp + 0.01) > 0.72) { p.dodge = 1.5; yell(); }
      p.dodge -= dt; const near = Math.hypot(x - px, z - pz) < 1.1;
      p.off += ((p.dodge > 0.4 ? 2.6 : 0) - p.off) * (1 - Math.exp(-dt * (p.dodge > 0.4 ? 9 : 2)));
      const go = p.dodge <= 0 && !near; if (go) p.s += p.dir * p.v * dt;
      const [bx, bz] = at(p.s + p.dir * 0.4), cx = p.c.root.position;
      cx.set(x, 0, z); const vis = Math.hypot(x - px, z - pz) < 75; p.c.root.visible = vis; if (!vis) continue;
      const h = p.dodge > 0 ? Math.atan2(-dx, -dz) : Math.atan2(p.bx + bx - x, p.bz + bz - z), cur = p.c.root.rotation;
      cur.y += Math.atan2(Math.sin(h - cur.y), Math.cos(h - cur.y)) * (1 - Math.exp(-dt * 8));
      p.c.mode = p.dodge > 0.4 ? 'dodge' : go ? 'walk' : 'idle'; p.c.speed = p.v; p.c.update(dt);
    }
  }
}

/** Pistas a la vista: cola de clientes si a la tienda le va bien, persiana cerrada si algo pasa. */
export class ShopClues {
  group = new THREE.Group();
  private people: Character[] = [];
  private r = rng(int());
  private sign = signTex('CERRADO', '#c8321f', '#ffffff', 512, 128, 'Disculpe las molestias');
  set(clues: Clue[]) {
    this.people.forEach((c) => c.dispose()); this.people = []; this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.group.clear();
    for (const k of clues) {
      const c = coOf(k.id), nx = Math.sin(c.ry), nz = Math.cos(c.ry), at = (l: number, f: number, y = 0) => new THREE.Vector3(c.x + nx * f + nz * l, y, c.z + nz * f - nx * l);
      if (k.good) for (let i = 0; i < 7; i++) { const p = new Character(randomLook(this.r)); p.root.position.copy(at(c.w / 2 - 1.6 - i * 0.95, 0.75 + (i % 2) * 0.12)); p.root.rotation.y = c.ry + Math.PI / 2 + (i === 3 ? 1.6 : 0); p.mode = 'idle'; this.people.push(p); this.group.add(p.root); }
      else {
        const s = new THREE.Mesh(new THREE.BoxGeometry(c.w - 0.5, 2.7, 0.08), SHUTTER); s.position.copy(at(0, 0.24, 1.35)); s.rotation.y = c.ry; this.group.add(s);
        const t = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: this.sign, color: '#e8e8e8' })); t.position.copy(at(0, 0.31, 1.5)); t.rotation.y = c.ry; this.group.add(t);
      }
    }
  }
  update(dt: number, x: number, z: number) { for (const p of this.people) { p.root.visible = Math.hypot(p.root.position.x - x, p.root.position.z - z) < 70; if (p.root.visible) p.update(dt); } }
}
const SHUTTER = new THREE.MeshStandardMaterial({ map: canvasTex(64, 128, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#8b9299' : '#a9b0b6'; c.fillRect(0, i * 8, 64, 8); } }), roughness: 0.6 });
const int = () => Math.floor(Math.random() * 1e6);

/** Marcas de llanta y humo al derrapar. */
export class Skids {
  group = new THREE.Group();
  private marks: THREE.InstancedMesh; private puffs: THREE.InstancedMesh; private n = 0; private k = 0; private d = 0;
  private live: { p: THREE.Vector3; t: number; s: number }[] = Array.from({ length: 26 }, () => ({ p: new THREE.Vector3(), t: 0, s: 1 }));
  constructor() {
    const g = new THREE.PlaneGeometry(0.2, 0.62); g.rotateX(-Math.PI / 2);
    this.marks = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#15171a', transparent: true, opacity: 0.5, depthWrite: false }), 360); this.marks.count = 0;
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#f2f2f2', transparent: true, opacity: 0.42, depthWrite: false }), 26);
    this.marks.frustumCulled = this.puffs.frustumCulled = false; this.group.add(this.marks, this.puffs);
  }
  update(dt: number, on: boolean, x: number, z: number, h: number, v: number) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    this.d += v * dt;
    if (on && this.d > 0.42) {
      this.d = 0;
      for (const s of [-0.72, 0.72]) {
        const px = x - Math.sin(h) * 1.18 + Math.cos(h) * s, pz = z - Math.cos(h) * 1.18 - Math.sin(h) * s, y = groundY(px, pz) + 0.035;
        this.marks.setMatrixAt(this.n++ % 360, m.compose(new THREE.Vector3(px, y, pz), q.setFromAxisAngle(up, h), one)); this.marks.count = Math.min(360, this.n); this.marks.instanceMatrix.needsUpdate = true;
        if (Math.random() < 0.6) { const f = this.live[this.k++ % 26]; f.p.set(px, y + 0.2, pz); f.t = 1; f.s = 0.3 + Math.random() * 0.25; }
      }
    }
    this.live.forEach((f, i) => { if (f.t > 0) { f.t -= dt * 1.3; f.p.y += dt * 0.7; } const s = f.t > 0 ? f.s * (1.9 - f.t) * Math.min(1, f.t * 3) : 0; this.puffs.setMatrixAt(i, m.compose(f.p, q.identity(), one.clone().multiplyScalar(s))); }); this.puffs.instanceMatrix.needsUpdate = true;
  }
}

/** Conos, tachos y cajas: el auto los manda a volar. */
export class Knock {
  group = new THREE.Group();
  private items: { m: THREE.Object3D; p: THREE.Vector3; v: THREE.Vector3; w: THREE.Vector3; home: THREE.Vector3; live: boolean; t: number; r: number }[] = [];
  constructor(bins: [number, number][]) {
    const part = (g: THREE.BufferGeometry, c: string, y: number) => { g.translate(0, y, 0); return norm(paint(g, c)); };
    const bin = mergeGeometries([part(new THREE.CylinderGeometry(0.3, 0.25, 0.8, 14), '#2f8f74', 0.4), part(new THREE.CylinderGeometry(0.33, 0.33, 0.08, 14), '#1f5f4d', 0.82), part(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 10), '#d8dcd6', 0.87)], false)!;
    const cone = mergeGeometries([part(new THREE.CylinderGeometry(0.03, 0.2, 0.62, 14), '#ff7a2b', 0.34), part(new THREE.CylinderGeometry(0.1, 0.135, 0.14, 14), '#ffffff', 0.36), part(new THREE.BoxGeometry(0.44, 0.04, 0.44), '#ff7a2b', 0.02)], false)!;
    const box = mergeGeometries([part(new THREE.BoxGeometry(0.6, 0.5, 0.5), '#c99a62', 0.25), part(new THREE.BoxGeometry(0.62, 0.02, 0.1), '#e9d3a8', 0.5)], false)!;
    const add = (g: THREE.BufferGeometry, x: number, z: number, r: number) => { const m = new THREE.Mesh(g, mats.matte); m.castShadow = true; m.position.set(x, groundY(x, z), z); this.group.add(m); this.items.push({ m, p: m.position, v: new THREE.Vector3(), w: new THREE.Vector3(), home: m.position.clone(), live: false, t: 0, r }); };
    bins.forEach(([x, z]) => add(bin, x, z, 0.3));
    for (const [x, z] of [[-27.5, 14], [-27.5, 16.2], [-27.5, 18.4], [27.5, -18], [27.5, -16], [27.5, -14], [4, 27.6], [6.4, 27.6], [8.8, 27.6]]) add(cone, x, z, 0.2);
    for (const [x, z] of [[45, -39.4], [45.7, -39.2], [45.3, -39.9], [-39.6, 58.5], [-39.5, 59.2], [70, -40]]) add(box, x, z, 0.3);
  }
  solids(): { x: number; z: number; r: number }[] { return this.items.filter((i) => !i.live).map((i) => ({ x: i.p.x, z: i.p.z, r: i.r })); }
  reset() { for (const i of this.items) { i.live = false; i.t = 0; i.p.copy(i.home); i.m.rotation.set(0, 0, 0); } }
  hit(x: number, z: number, h: number, vx: number, vz: number): boolean {
    const sp = Math.hypot(vx, vz); if (sp < 1.2) return false; let any = false;
    for (const i of this.items) {
      if (i.live && i.p.y > 0.8) continue;
      const dx = i.p.x - x, dz = i.p.z - z, f = dx * Math.sin(h) + dz * Math.cos(h), l = dx * Math.cos(h) - dz * Math.sin(h);
      if (Math.abs(f) < 2.1 + i.r && Math.abs(l) < 0.95 + i.r && i.t <= 0) { i.live = true; i.t = 0.35; any = true; i.v.set(vx * 1.05 + Math.cos(h) * l * 2.4, 2.2 + sp * 0.3, vz * 1.05 - Math.sin(h) * l * 2.4); i.w.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14); }
    }
    return any;
  }
  update(dt: number, boxes: Box[]) {
    for (const i of this.items) {
      i.t -= dt; if (!i.live || i.v.lengthSq() < 0.001) continue;
      i.v.y -= 14 * dt; i.p.addScaledVector(i.v, dt); i.m.rotation.x += i.w.x * dt; i.m.rotation.y += i.w.y * dt; i.m.rotation.z += i.w.z * dt;
      const g = groundY(i.p.x, i.p.z) + 0.2;
      if (i.p.y < g) { i.p.y = g; i.v.y = Math.abs(i.v.y) * 0.35; i.v.x *= 0.6; i.v.z *= 0.6; i.w.multiplyScalar(0.5); if (i.v.length() < 0.6) { i.v.set(0, 0, 0); i.m.rotation.set(Math.PI / 2, i.m.rotation.y, 0); } }
      for (const b of boxes) if (i.p.y < b.y1 && i.p.x > b.x0 - 0.2 && i.p.x < b.x1 + 0.2 && i.p.z > b.z0 - 0.2 && i.p.z < b.z1 + 0.2) { i.p.x -= i.v.x * dt * 2; i.p.z -= i.v.z * dt * 2; i.v.x *= -0.4; i.v.z *= -0.4; break; }
    }
  }
}
