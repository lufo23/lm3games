// Los piques de la Costa Verde: rivales de otras apps, tránsito que estorba y un patrullero que barre al último.
import * as THREE from 'three';
import { kinds, rival, vehicleMesh, type Kind } from '../actors/vehicles';
import { COSTA, costaD, costaH, costaP, costaS, DERRUMBES } from '../world/costa';
import type { TCar } from '../actors/life';

export interface Grupo { id: string; name: string; bet: number; /** Velocidad tope de cada rival, en m/s. */ top: number[]; who: string[]; level: number }
export const GRUPOS: Grupo[] = [
  { id: 'novatos', name: 'Los Novatos', bet: 5, top: [13.7, 14.4, 15], who: ['El Sobrino', 'La Practicante', 'Don Cuarentón'], level: 0 },
  { id: 'bravos', name: 'Los Bravos', bet: 10, top: [16.2, 17.2, 18.2], who: ['La Flaca Nitro', 'El Causa Turbo', 'Chispa'], level: 1 },
  { id: 'leyendas', name: 'Las Leyendas', bet: 20, top: [19.8, 21, 22.2], who: ['La Reina del Caballito', 'El Sin Espejos', 'Papa Rellena'], level: 2 },
];
export const RETOS = ['¿Con esa moto? Qué valiente.', 'Te espero en la meta, causa.', 'Mi tía corre más con el carrito del súper.', 'Hoy no llego tarde a ningún pedido.'];
export const PICAS = ['¡Permiso, que se enfría!', '¡Chau, chau, chau!', '¿Eso es todo?', '¡Nos vemos en la meta!'];

interface Rival { name: string; car: TCar; s: number; lat: number; want: number; lane: number; v: number; top: number; delay: number; done: number; wheel: number; talk: number }
interface Obst { car: TCar; s: number; lat: number; v: number; cruise: number }
const DUMMY = { p: [[0, 0], [0, 1]] as [number, number][], len: 1, dir: 0, to: [0, 0] as [number, number], stop: false, ns: true };
const carOf = (k: Kind, mesh: THREE.Group): TCar => ({ x: 0, z: 0, h: 0, v: 0, seg: DUMMY, s: 0, stuck: 0, ghost: 0, honk: 0, mesh, turning: false, cruise: 0, k, halt: 0, close: 0 });
const COLORS: [string, string, string][] = [['#f2f2f2', '#ff9d1e', '#17101f'], ['#3a3f46', '#1fb5a8', '#ffffff'], ['#ffd23f', '#e84fa0', '#ffffff']];

export class Pique {
  group = new THREE.Group(); rivals: Rival[] = []; private obst: Obst[] = []; cars: TCar[] = [];
  /** Negativo mientras cuenta la salida. */ t = -3.6; s = 0; lat = 0; place = 4; done = 0; wrong = 0;
  /** Patrullero: aparece a mitad de carrera, detrás de todos. */ cop?: { s: number; v: number; mesh: THREE.Group; on: boolean };

  constructor(public g: Grupo, public bet: number, police: THREE.Group) {
    g.top.forEach((top, i) => { const k = rival(g.level, ...COLORS[i]), mesh = vehicleMesh(k), lat = [-4.6, -1.5, 4.6][i]; this.group.add(mesh); this.rivals.push({ name: g.who[i], car: carOf(k, mesh), s: 0, lat, want: lat, lane: lat, v: 0, top, delay: 0.1 + Math.random() * 0.35, done: 0, wheel: 0, talk: 3 + i * 4 }); });
    const all = kinds().filter((k) => k.type !== 'moto'); [120, 180, 255, 310, 385, 470, 545, 610, 690, 760, 840].forEach((s, i) => { const k = all[(i * 5 + g.level) % all.length], mesh = vehicleMesh(k); this.group.add(mesh); this.obst.push({ car: carOf(k, mesh), s, lat: [4.6, -4.6, 0][(i * 2) % 3], v: 5 + (i % 3), cruise: 5 + (i % 3) }); });
    this.cars = [...this.rivals.map((r) => r.car), ...this.obst.map((o) => o.car)]; this.cop = { s: -60, v: 0, mesh: police, on: false }; police.visible = false; this.group.add(police); this.put();
  }
  private set(c: TCar, s: number, lat: number, v: number, tilt = 0) { const [x, z] = costaP(s, lat); c.x = x; c.z = z; c.h = costaH(s); c.v = v; c.mesh.position.set(x, -0.12, z); c.mesh.rotation.set(-tilt, c.h, 0, 'YXZ'); }
  private put() { for (const r of this.rivals) { this.set(r.car, r.s, r.lat, r.v, r.wheel); r.car.mesh.rotation.z = (r.want - r.lat) * 0.1; } for (const o of this.obst) this.set(o.car, o.s, o.lat, o.v); }

  /** Devuelve un aviso cuando pasa algo: 'meta' al llegar, 'preso' si lo alcanza el patrullero. */
  update(dt: number, x: number, z: number, v: number, down: boolean, say: (r: Rival) => void): 'meta' | 'preso' | null {
    this.t += dt; const q = costaS(x, z); this.s = q.s; this.lat = q.lat; if (this.t < 0) return null;
    // Un choque frena al carro (car.v); de a poco recupera su paso
    for (const o of this.obst) { o.v = Math.min(o.car.v + 4 * dt, o.cruise); o.s += (o.v * dt) / Math.hypot(1, costaD(o.s)); }
    for (const r of this.rivals) {
      if (this.t < r.delay) continue; r.v = r.car.v; const gap = this.s - r.s, elastic = 1 + THREE.MathUtils.clamp(gap / 420, -0.07, 0.07);
      // Mira adelante y se abre por donde haya sitio
      const block = (lat: number) => { let near = 99; const see = (s: number, l: number, w: number) => { const f = s - r.s; if (f > 0.5 && f < 8 + r.v * 1.5 && Math.abs(l - lat) < w) near = Math.min(near, f); }; for (const o of this.obst) see(o.s - o.car.k.L / 2, o.lat, 0.9 + o.car.k.W / 2); for (const w of this.rivals) if (w !== r && w.v < r.v + 0.5) see(w.s, w.lat, 1); for (const [s, l] of DERRUMBES) see(s - 1.5, l, 2.4); if (v < r.v) see(this.s, this.lat, 1.1); return near; };
      let best = r.want, bs = -1e9; for (const l of [-5.6, -3.4, -1.2, 1.2, 3.4, 5.6]) { const sc = Math.min(45, block(l)) * 1.4 - Math.abs(l - r.lat) * 1.6 - Math.abs(l - r.lane) * 0.5; if (sc > bs) { bs = sc; best = l; } } r.want = best;
      const free = block(r.lat), top = r.done ? 9 : Math.min(r.top * elastic, free < 7 ? 6 : 99); r.v += THREE.MathUtils.clamp(top - r.v, -16 * dt, (r.v < 6 ? 11 : 6.5) * dt);
      // No le cierra el paso a quien va al costado
      let side = THREE.MathUtils.clamp(r.want - r.lat, -1, 1) * Math.min(3.6, r.v * 0.35) * dt; const next = r.lat + side; if (r.s < 14 || [{ s: this.s, lat: this.lat }, ...this.rivals.filter((w) => w !== r)].some((w) => Math.abs(w.s - r.s) < 2.8 && Math.abs(w.lat - next) < 1.3 && Math.abs(w.lat - next) < Math.abs(w.lat - r.lat))) side = 0; r.lat += side; const was = r.s; r.s += (r.v * dt) / Math.hypot(1, costaD(r.s)); if (was < COSTA.len && r.s >= COSTA.len) r.done = this.t;
      if (r.s > COSTA.len + 60) r.v = 0; r.wheel = THREE.MathUtils.damp(r.wheel, Math.sin(this.t * 0.7 + r.top) > 0.86 && free > 30 ? 0.55 : 0, 6, dt);
      r.talk -= dt; if (r.talk < 0 && Math.abs(gap) < 12) { r.talk = 9 + Math.random() * 8; say(r); }
    }
    this.put(); this.place = 1 + this.rivals.filter((r) => (this.done ? r.done && r.done < this.done : r.s > this.s)).length;
    const c = this.cop!; if (!c.on && this.t > 14) { c.on = true; c.s = Math.min(this.s, ...this.rivals.map((r) => r.s)) - 75; c.mesh.visible = true; }
    if (c.on) { const lead = this.s - c.s; c.v = THREE.MathUtils.damp(c.v, this.g.top[0] * (down ? 0.35 : lead > 90 ? 1.05 : 0.82), 1.5, dt); c.s = Math.min(COSTA.len - 30, c.s + (c.v * dt) / Math.hypot(1, costaD(c.s))); const [px, pz] = costaP(c.s, 1.5); c.mesh.position.set(px, -0.12, pz); c.mesh.rotation.y = costaH(c.s); if (!this.done && lead < 4) return 'preso'; }
    if (!this.done && this.s >= COSTA.len) { this.done = this.t; this.place = 1 + this.rivals.filter((r) => r.done).length; return 'meta'; }
    return null;
  }
  /** Distancia del patrullero, para la sirena. */
  get heat() { return this.cop!.on && !this.done ? Math.max(0, 1 - (this.s - this.cop!.s) / 80) : 0; }
}
