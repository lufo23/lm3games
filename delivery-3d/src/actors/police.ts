// Patrulleros: vigilan un cruce, ven si te pasas la roja y te persiguen por la pista.
import * as THREE from 'three';
import { mergeGeometries, paint, rng } from '../world/builder';
import { canvasTex, mats } from '../world/materials';
import { groundY, hasSignal, onRoad, route, RX, RZ, TRAIN_X } from '../world/grid';
import { carGeometry, lightMat, wheelGeometry } from './car';
import { Character, SKINS } from './character';

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Rótulo POLICÍA. Sin escudo: es una policía inventada. */
const rotulo = (bg: string, fg: string) => { const t = canvasTex(256, 64, (c) => { c.fillStyle = bg; c.fillRect(0, 0, 256, 64); c.fillStyle = fg; c.textAlign = 'center'; c.font = '900 46px Arial'; c.fillText('POLICÍA', 128, 49, 240); }, false); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }); };
const negro = rotulo('#1d3b2c', '#ffffff'), verde = rotulo('#f4f6f5', '#1f6a3f');
const V = '#4b5a3a', V2 = '#3a472d';

/** Uniforme de tránsito limeño: verde olivo, chaleco fosforescente, guantes blancos, kepí y botas altas. */
export function officer(seed: number) {
  const r = rng(seed), c = new Character({ body: r() < 0.4 ? 'f' : 'm', skin: SKINS[1 + Math.floor(r() * 3)], hair: '#17110e', hairStyle: 0, shirt: V, pants: V, shoes: '#111214', glasses: r() < 0.5, police: true }, 1.04);
  const g = (o: THREE.BufferGeometry, k: string) => paint(o.index ? o.toNonIndexed() : o, k), cyl = (a: number, b: number, h: number, y: number, k: string, z = 0) => { const q = new THREE.CylinderGeometry(a, b, h, 24); q.scale(1, 1, 1.08); q.translate(0, y, z); return g(q, k); };
  // Kepí: copa ancha inclinada, cinta negra, visera y estrella dorada
  const top = new THREE.CylinderGeometry(0.215, 0.165, 0.075, 24); top.rotateX(-0.12); top.scale(1, 1, 1.08); top.translate(0, 0.1, 0); const lid = new THREE.SphereGeometry(0.213, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2); lid.scale(1, 0.12, 1.08); lid.rotateX(-0.12); lid.translate(0, 0.135, 0); const brim = new THREE.CylinderGeometry(0.158, 0.17, 0.012, 24, 1, false, -1.25, 2.5); brim.scale(1, 1, 1.15); brim.rotateX(0.22); brim.translate(0, 0.005, 0.06); const star = new THREE.CylinderGeometry(0.03, 0.03, 0.012, 5); star.rotateX(Math.PI / 2 - 0.15); star.translate(0, 0.09, 0.2);
  const cap = new THREE.Mesh(mergeGeometries([g(top, V2), g(lid, V), cyl(0.163, 0.163, 0.05, 0.035, '#111214'), g(brim, '#0c0d0f'), g(star, '#e2b43a')], false)!, mats.soft); cap.position.set(0, 0.275, -0.01); cap.castShadow = true; c.bones.head.add(cap);
  for (const [z, ry, y] of [[-0.166, Math.PI, 0.2], [0.166, 0, 0.27]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(ry ? 0.24 : 0.13, ry ? 0.06 : 0.034), negro); m.position.set(ry ? 0 : 0.075, y, z); m.rotation.y = ry; m.rotation.x = ry ? 0.05 : -0.06; c.bones.spine.add(m); }
  return c;
}

export interface Unit { x: number; z: number; h: number; v: number; home: [number, number, number]; cross: [number, number]; mesh: THREE.Group; siren: THREE.Mesh; man: Character; mode: 'idle' | 'chase' | 'gone'; seen: number }

export class Police {
  group = new THREE.Group(); units: Unit[] = [];
  chaser?: Unit; private path: [number, number][] = []; private pathT = 0; private far = 0; time = 0; extra = 0; private t = 0;

  constructor(n: number) {
    const g = carGeometry('sedan', '#f4f6f5', { police: true }), wg = wheelGeometry(g.spec.wheel);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Group(); for (const [geo, mat] of [[g.paint, mats.gloss], [g.dark, mats.gloss], [g.lights, lightMat]] as const) { const me = new THREE.Mesh(geo, mat); me.castShadow = mat !== lightMat; m.add(me); }
      for (const z of [g.spec.axF, g.spec.axR]) for (const s of [1, -1]) { const w = new THREE.Mesh(wg, mats.gloss); w.position.set(s * (g.spec.W / 2 - 0.1), g.spec.wheel, z); m.add(w); }
      for (const k of [1, -1]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.24), verde); t.position.set(k * (g.spec.W / 2 + 0.012), 0.55, 0.05); t.rotation.y = (k * Math.PI) / 2; m.add(t); }
      const siren = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff2b2b', transparent: true, opacity: 0.55, toneMapped: false })); siren.position.set(0, 1.55, -0.35); siren.visible = false; m.add(siren);
      const man = officer(i * 31 + 5); this.group.add(m, man.root);
      this.units.push({ x: 0, z: 0, h: 0, v: 0, home: [0, 0, 0], cross: [0, 0], mesh: m, siren, man, mode: 'gone', seen: 0 }); m.visible = man.root.visible = false;
    }
  }

  /** Un patrullero suelto, para los piques. */
  spare() { const u = this.units[this.units.length - 1].mesh.clone(); u.visible = true; u.traverse((o) => { o.visible = true; }); return u; }

  /** Reparte los patrulleros en cruces distintos, a entre 45 y 150 m de (ax, az). */
  post(count: number, ax: number, az: number) {
    const used: [number, number][] = []; this.units.forEach((u, k) => { if (u === this.chaser) return; if (k >= count) { this.hide(u); return; } const q = this.free(ax, az, used); used.push(q); this.station(u, q); });
  }
  private free(ax: number, az: number, used: [number, number][]): [number, number] {
    const all: [number, number][] = []; RX.forEach((x, i) => RZ.forEach((z, j) => { const d = Math.hypot(x - ax, z - az); if (hasSignal(i, j) && d > 45 && d < 150 && !used.some(([a, b]) => Math.abs(a - i) + Math.abs(b - j) < 2)) all.push([i, j]); }));
    return all[Math.floor(Math.random() * all.length)] ?? [3, 3];
  }
  /** Los que quedaron lejos se mudan cerca de la nueva ruta. */
  follow(ax: number, az: number) { const at = (u: Unit): [number, number] => [RX.indexOf(u.cross[0]), RZ.indexOf(u.cross[1])]; for (const u of this.units) if (u.mode === 'idle' && Math.hypot(u.x - ax, u.z - az) > 170) this.station(u, this.free(ax, az, this.units.filter((o) => o.mode === 'idle' && o !== u).map(at))); }
  private station(u: Unit, [i, j]: [number, number]) {
    const x = RX[i], z = RZ[j], sx = i === 0 ? 1 : i === RX.length - 1 ? -1 : Math.random() < 0.5 ? 1 : -1, sz = j === 0 ? 1 : j === RZ.length - 1 ? -1 : Math.random() < 0.5 ? 1 : -1;
    u.cross = [x, z]; u.home = [x + sx * 8.7, z + sz * 8.7, Math.atan2(sx, -sz)]; [u.x, u.z, u.h] = u.home; u.v = 0; u.mode = 'idle'; u.mesh.visible = u.man.root.visible = true; u.siren.visible = false;
    u.man.root.position.set(x + sx * 7.1, 0, z + sz * 7.1); u.man.root.rotation.y = Math.atan2(-sx, -sz); u.man.mode = 'stand';
  }
  private hide(u: Unit) { u.mode = 'gone'; u.mesh.visible = u.man.root.visible = false; }

  /** ¿Alguien vio lo que pasó en este cruce? */
  witness(x: number, z: number) { return this.units.find((u) => u.mode === 'idle' && Math.hypot(u.cross[0] - x, u.cross[1] - z) < 5); }
  near(x: number, z: number, d: number) { return this.units.find((u) => u.mode === 'idle' && Math.hypot(u.x - x, u.z - z) < d); }
  start(u: Unit) { this.chaser = u; u.mode = 'chase'; u.v = 0; this.time = this.far = this.pathT = 0; this.extra = 0; u.man.root.visible = false; }
  end() { const u = this.chaser; this.chaser = undefined; if (u) this.hide(u); }

  update(dt: number, px: number, pz: number, speed: number): 'caught' | 'lost' | 'bored' | null {
    this.t += dt; for (const u of this.units) if (u.mode !== 'gone') { const vis = Math.hypot(u.x - px, u.z - pz) < 130; u.mesh.visible = vis; if (u.mode === 'idle') { u.man.root.visible = vis; if (vis) u.man.update(dt); } }
    const u = this.chaser; let out: 'caught' | 'lost' | 'bored' | null = null;
    if (u) {
      this.time += dt; this.pathT -= dt; const d = Math.hypot(px - u.x, pz - u.z), road = onRoad(px, pz);
      if (this.pathT < 0) { this.pathT = 0.3; this.path = route(u.x, u.z, px, pz).slice(1); if (d < 20 && road) this.path = [[px, pz]]; }
      while (this.path.length > 1 && Math.hypot(this.path[0][0] - u.x, this.path[0][1] - u.z) < 5) this.path.shift();
      const [t0, tz] = this.path[0] ?? [px, pz], tx = Math.abs(t0 - TRAIN_X) < 1.5 && Math.abs(tz - u.z) > 8 ? TRAIN_X + (tz > u.z ? -3 : 3) : t0, e = angle(Math.atan2(tx - u.x, tz - u.z) - u.h), td = Math.hypot(tx - u.x, tz - u.z);
      const top = this.time < 1.8 ? 0 : Math.min(speed, Math.abs(e) > 0.5 ? 5.5 : td < 4 ? td * 1.5 : 99); u.v += THREE.MathUtils.clamp(top - u.v, -18 * dt, 7.5 * dt);
      u.h += THREE.MathUtils.clamp(e, -3.4 * dt, 3.4 * dt) * Math.min(1, u.v / 3); u.x += Math.sin(u.h) * u.v * dt; u.z += Math.cos(u.h) * u.v * dt;
      u.siren.visible = true; (u.siren.material as THREE.MeshBasicMaterial).color.set(Math.floor(this.t * 6) % 2 ? '#ff2b2b' : '#2b62ff');
      this.far = d > 38 ? this.far + dt : 0; if (d < 4.8 && this.time > 1) out = 'caught'; else if (this.far > 3) out = 'lost'; else if (this.time > 38) out = 'bored';
    }
    for (const c of this.units) if (c.mesh.visible) { c.mesh.position.set(c.x, groundY(c.x, c.z), c.z); c.mesh.rotation.y = c.h; }
    return out;
  }
}
