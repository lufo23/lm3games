// Vida del barrio: tránsito que respeta semáforos, peatones y objetos que salen volando.
import * as THREE from 'three';
import { mergeGeometries, paint, rng, type Box } from '../world/builder';
import { mats } from '../world/materials';
import { BX, BZ, groundY, hasSignal, inGrid, OVALO, RX, RZ, signalFor } from '../world/grid';
import { kinds, vehicleMesh, type Kind } from './vehicles';
import { Character, randomLook } from './character';

interface Seg { p: [number, number][]; len: number; dir: number; to: [number, number]; stop: boolean; ns: boolean }
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // sur, este, norte, oeste

function straight(i: number, j: number, d: number): Seg {
  const [dx, dz] = DIRS[d], x = RX[i], z = RZ[j], rx = -dz * 3, rz = dx * 3; // derecha del sentido de marcha
  const a: [number, number] = [x + dx * 9 + rx, z + dz * 9 + rz], b: [number, number] = [x + dx * 55 + rx, z + dz * 55 + rz];
  const ni = i + dx, nj = j + dz;
  return { p: [a, b], len: 46, dir: d, to: [ni, nj], stop: hasSignal(ni, nj), ns: dz !== 0 };
}
function turn(from: Seg, d: number): Seg {
  const next = straight(from.to[0], from.to[1], d), a = from.p[from.p.length - 1], b = next.p[0], [dx] = DIRS[from.dir];
  const c: [number, number] = d === from.dir ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : dx !== 0 ? [b[0], a[1]] : [a[0], b[1]];
  const p: [number, number][] = []; let len = 0;
  for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t; p.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); if (i) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); }
  if (RX[from.to[0]] === OVALO.x && RZ[from.to[1]] === OVALO.z) {
    // Óvalo: lo rodea dejando la isla a la izquierda
    const { x, z, lane } = OVALO, a0 = Math.atan2(a[1] - z, a[0] - x), ra = Math.hypot(a[0] - x, a[1] - z); let a1 = Math.atan2(b[1] - z, b[0] - x); while (a1 > a0) a1 -= Math.PI * 2; const n = Math.ceil((a0 - a1) / 0.2); p.length = 0; len = 0;
    for (let i = 0; i <= n; i++) { const t = i / n, q = a0 + (a1 - a0) * t, r = ra + (lane - ra) * Math.min(1, Math.sin(Math.PI * t) * 1.6); p.push([x + Math.cos(q) * r, z + Math.sin(q) * r]); if (i) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); }
  }
  return { p, len, dir: d, to: from.to, stop: false, ns: false };
}

export interface TCar { x: number; z: number; h: number; v: number; seg: Seg; s: number; stuck: number; ghost: number; honk: number; mesh: THREE.Group; turning: boolean; cruise: number; k: Kind; halt: number; /** Ya te contó como "pegadito". */ close: number }

export class Traffic {
  cars: TCar[] = [];
  group = new THREE.Group();
  private r = rng(9); private segs: Seg[] = []; private check = 0;

  constructor(n: number) {
    const all = kinds();
    for (let i = 0; i < RX.length; i++) for (let j = 0; j < RZ.length; j++) for (let d = 0; d < 4; d++) if (inGrid(i + DIRS[d][0], j + DIRS[d][1])) this.segs.push(straight(i, j, d));
    for (let i = 0; i < n; i++) {
      const k = all[i % all.length], m = vehicleMesh(k); this.group.add(m);
      this.cars.push({ x: 1e4, z: 1e4, h: 0, v: 6, seg: this.segs[0], s: 0, stuck: 0, ghost: 0, honk: 0, mesh: m, turning: false, cruise: k.cruise * (0.88 + this.r() * 0.3), k, halt: 6 + this.r() * 14, close: 0 });
    }
  }
  /** Reparte los vehículos alrededor del jugador, para que siempre haya tránsito cerca. */
  scatter(px: number, pz: number) { for (const c of this.cars) { c.x = c.z = 1e4; } for (const c of this.cars) this.spawn(c, px, pz, 20, 125, 0, 0); }
  private spawn(c: TCar, px: number, pz: number, min: number, max: number, fx: number, fz: number) {
    for (let t = 0; t < 40; t++) {
      const q = this.segs[Math.floor(this.r() * this.segs.length)], s = 3 + this.r() * 38, [a, b] = q.p, x = a[0] + ((b[0] - a[0]) * s) / q.len, z = a[1] + ((b[1] - a[1]) * s) / q.len, d = Math.hypot(x - px, z - pz);
      if (d < min || d > max || (t < 25 && (x - px) * fx + (z - pz) * fz > 30 && d < max * 0.8) || this.cars.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < 6 + (o.k.L + c.k.L) / 2)) continue;
      c.seg = q; c.s = s; c.turning = false; c.v = 5; c.stuck = c.ghost = 0; c.h = Math.atan2(b[0] - a[0], b[1] - a[1]); this.place(c); return;
    }
  }

  private place(c: TCar) {
    let s = c.s; const p = c.seg.p;
    for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s <= l || i === p.length - 1) { const t = s / l, dx = (p[i][0] - p[i - 1][0]) / l, dz = (p[i][1] - p[i - 1][1]) / l, h = Math.atan2(dx, dz); c.x = p[i - 1][0] + dx * l * t - dz * c.k.side; c.z = p[i - 1][1] + dz * l * t + dx * c.k.side; c.h += Math.atan2(Math.sin(h - c.h), Math.cos(h - c.h)) * (c.turning ? (c.k.type === 'bus' ? 0.14 : 0.25) : 0.4); break; } s -= l; }
    c.mesh.position.set(c.x, -0.12, c.z); c.mesh.rotation.set(0, c.h, c.k.type === 'moto' && c.turning ? 0.12 : 0);
  }

  /** obst: jugador y patrullero. */
  update(dt: number, clock: number, obst: { x: number; z: number; r: number }[], yaw: number, view: number, onHonk: (c: TCar) => void) {
    const P = obst[0]; if ((this.check -= dt) < 0) { this.check = 0.4; for (const c of this.cars) if (Math.hypot(c.x - P.x, c.z - P.z) > view * 0.95) this.spawn(c, P.x, P.z, view * 0.5, view * 0.92, Math.sin(yaw), Math.cos(yaw)); }
    for (const c of this.cars) {
      const k = c.k, half = k.L / 2; let target = c.turning ? (k.type === 'bus' ? 4.2 : 5.5) : c.cruise; const left = c.seg.len - c.s, fx = Math.sin(c.h), fz = Math.cos(c.h);
      if (c.seg.stop && signalFor(c.seg.ns, clock) !== 2 && left < 18 && left > 0.3 && !(k.type === 'mototaxi' && c.halt % 1 < 0.25)) target = Math.min(target, Math.max(0, (left - 1 - Math.max(0, half - 2.3)) * 0.9));
      else if (!c.turning && left < 10) target = Math.min(target, 6.5);
      // La combi y el bus paran donde les da la gana: "baja, baja"
      if ((k.type === 'combi' || k.type === 'bus') && !c.turning) { c.halt -= dt; if (c.halt < 0) { target = 0; if (c.halt < -2.4) c.halt = 12 + this.r() * 18; } }
      let blocked = false;
      const see = (x: number, z: number, w: number, mine: boolean) => { const dx = x - c.x, dz = z - c.z, f = dx * fx + dz * fz - half; if (f < 0 || f > 14 + half) return; const l = Math.abs(dx * fz - dz * fx); if (f < (mine ? 2.6 + c.v * 0.42 : 4.2 + c.v * 0.9) + w && l < k.W / 2 + w + 0.12) { target = Math.min(target, Math.max(0, (f - 1 - w) * 1.1)); if (f < 3.2 + w) { blocked = true; if (mine && c.v < 1) { c.honk += dt; if (c.honk > 2.2) { c.honk = -3; onHonk(c); } } } } };
      if (c.ghost <= 0) for (const o of this.cars) { if (o === c || Math.abs(o.x - c.x) > 26 || Math.abs(o.z - c.z) > 26) continue; const w = o.k.W / 2; if (o.k.L > 6) for (const q of [-3.6, 0, 3.6]) see(o.x + Math.sin(o.h) * q, o.z + Math.cos(o.h) * q, w, false); else see(o.x, o.z, w, false); }
      for (const o of obst) see(o.x, o.z, o.r, true);
      c.stuck = blocked && c.v < 0.3 ? c.stuck + dt : 0; c.ghost -= dt; if (c.stuck > 6) { c.ghost = 2.5; c.stuck = 0; }
      c.v += THREE.MathUtils.clamp(target - c.v, -16 * dt, 5 * dt); if (c.v < 0.02) c.v = 0;
      c.s += c.v * dt;
      if (c.s >= c.seg.len) {
        c.s -= c.seg.len;
        if (c.turning) { c.seg = straight(c.seg.to[0], c.seg.to[1], c.seg.dir); c.turning = false; }
        else { const opts = [0, 1, 2, 3].filter((d) => (d + 2) % 4 !== c.seg.dir && inGrid(c.seg.to[0] + DIRS[d][0], c.seg.to[1] + DIRS[d][1])); c.seg = turn(c.seg, opts[Math.floor(this.r() * opts.length)]); c.turning = true; }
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
      this.list.push({ c, bx: BX[i % 3], bz: BZ[1 + (Math.floor(i / 3) % 3)], s: r() * 188, dir: r() < 0.5 ? 1 : -1, v: 1.15 + r() * 0.5, dodge: 0, off: 0, wait: 0 });
    }
  }
  update(dt: number, car: { x: number; z: number; vx: number; vz: number }, px: number, pz: number, yell: () => void) {
    const H = 23.5, side = H * 2;
    for (const p of this.list) {
      // Los que quedaron lejos reaparecen en una manzana cercana
      if (Math.abs(p.bx - px) > 105 || Math.abs(p.bz - pz) > 105) { const near = (a: number[], v: number) => { const o = a.filter((q) => Math.abs(q - v) < 100); return o[Math.floor(Math.random() * o.length)] ?? a[0]; }; p.bx = near(BX, px); p.bz = near(BZ, pz); p.s = Math.random() * 188; }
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

/** Marcas de llanta y humo al derrapar. */
export class Skids {
  group = new THREE.Group();
  private marks: THREE.InstancedMesh; private puffs: THREE.InstancedMesh; private n = 0; private k = 0; private d = 0;
  private live: { p: THREE.Vector3; t: number; s: number }[] = Array.from({ length: 26 }, () => ({ p: new THREE.Vector3(), t: 0, s: 1 }));
  constructor() {
    const g = new THREE.PlaneGeometry(0.13, 0.6); g.rotateX(-Math.PI / 2);
    this.marks = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#15171a', transparent: true, opacity: 0.5, depthWrite: false }), 360); this.marks.count = 0;
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#f2f2f2', transparent: true, opacity: 0.42, depthWrite: false }), 26);
    this.marks.frustumCulled = this.puffs.frustumCulled = false; this.group.add(this.marks, this.puffs);
  }
  update(dt: number, on: boolean, x: number, z: number, h: number, v: number) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    this.d += v * dt;
    if (on && this.d > 0.42) {
      this.d = 0;
      for (const s of [0]) {
        const px = x - Math.sin(h) * 0.65 + Math.cos(h) * s, pz = z - Math.cos(h) * 0.65 - Math.sin(h) * s, y = groundY(px, pz) + 0.035;
        this.marks.setMatrixAt(this.n++ % 360, m.compose(new THREE.Vector3(px, y, pz), q.setFromAxisAngle(up, h), one)); this.marks.count = Math.min(360, this.n); this.marks.instanceMatrix.needsUpdate = true;
        if (Math.random() < 0.6) { const f = this.live[this.k++ % 26]; f.p.set(px, y + 0.2, pz); f.t = 1; f.s = 0.3 + Math.random() * 0.25; }
      }
    }
    this.live.forEach((f, i) => { if (f.t > 0) { f.t -= dt * 1.3; f.p.y += dt * 0.7; } const s = f.t > 0 ? f.s * (1.9 - f.t) * Math.min(1, f.t * 3) : 0; this.puffs.setMatrixAt(i, m.compose(f.p, q.identity(), one.clone().multiplyScalar(s))); }); this.puffs.instanceMatrix.needsUpdate = true;
  }
}

/** Conos, tachos y cajas: la moto los manda a volar. */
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
    for (const [x, z] of [[45, -39.4], [45.7, -39.2], [-39.6, 58.5], [-39.5, 59.2], [70, -40]]) add(box, x, z, 0.3);
  }
  solids(): { x: number; z: number; r: number }[] { return this.items.filter((i) => !i.live).map((i) => ({ x: i.p.x, z: i.p.z, r: i.r })); }
  reset() { for (const i of this.items) { i.live = false; i.t = 0; i.p.copy(i.home); i.m.rotation.set(0, 0, 0); } }
  hit(x: number, z: number, h: number, vx: number, vz: number): boolean {
    const sp = Math.hypot(vx, vz); if (sp < 1.2) return false; let any = false;
    for (const i of this.items) {
      if (i.live && i.p.y > 0.8) continue;
      const dx = i.p.x - x, dz = i.p.z - z, f = dx * Math.sin(h) + dz * Math.cos(h), l = dx * Math.cos(h) - dz * Math.sin(h);
      if (Math.abs(f) < 1.1 + i.r && Math.abs(l) < 0.4 + i.r && i.t <= 0) { i.live = true; i.t = 0.35; any = true; i.v.set(vx * 1.05 + Math.cos(h) * l * 2.4, 2.2 + sp * 0.3, vz * 1.05 - Math.sin(h) * l * 2.4); i.w.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14); }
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
