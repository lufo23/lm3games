// El plano de la ciudad: pistas, manzanas, distritos, obstáculos de la pista y rutas del GPS.
import { rng } from './builder';

export const RX = [-96, -32, 32, 96, 160, 224, 288]; // pistas norte-sur
export const RZ = [-160, -96, -32, 32, 96, 160]; // pistas este-oeste
export const BX = [-64, 0, 64, 128, 192, 256], BZ = [-128, -64, 0, 64, 128]; // centros de manzana
export const HALF = 6; // media pista
/** Borde exterior de las pistas. */
export const X0 = RX[0] - HALF, X1 = RX[RX.length - 1] + HALF, Z0 = RZ[0] - HALF, Z1 = RZ[RZ.length - 1] + HALF;
/** Avenida con el tren elevado: tiene columnas al centro. */
export const TRAIN_X = 160;
const NI = RX.length, NJ = RZ.length;
export const inGrid = (i: number, j: number) => i >= 0 && i < NI && j >= 0 && j < NJ;
/** Hay semáforo en todos los cruces menos en las cuatro esquinas de la ciudad. */
export const hasSignal = (i: number, j: number) => inGrid(i, j) && !((i === 0 || i === NI - 1) && (j === 0 || j === NJ - 1));
/** 0 rojo, 1 ámbar, 2 verde. Ciclo de 16 segundos. */
export function signalFor(ns: boolean, t: number) { const p = (t + (ns ? 0 : 8)) % 16; return p < 6 ? 2 : p < 7.4 ? 1 : 0; }

// ---------- Distritos ----------
export type District = 'Barranco' | 'Miraflores' | 'San Isidro' | 'Surquillo' | 'Lince' | 'Gamarra' | 'Centro de Lima' | 'La Victoria' | 'Rímac' | 'Villa El Salvador' | 'San Juan de Lurigancho';
// Una fila por cada BZ, una columna por cada BX
const S: District = 'San Juan de Lurigancho', M: District = 'Miraflores', I: District = 'San Isidro', C: District = 'Centro de Lima';
const PLAN: District[][] = [
  ['Barranco', 'Barranco', 'Villa El Salvador', 'Villa El Salvador', S, S],
  [M, M, 'Surquillo', 'Gamarra', 'Gamarra', S],
  [M, M, I, C, C, S],
  [M, I, I, C, C, 'Rímac'],
  [M, M, 'Lince', 'La Victoria', 'Rímac', 'Rímac'],
];
const near = (a: number[], v: number) => a.reduce((m, q, i) => (Math.abs(q - v) < Math.abs(a[m] - v) ? i : m), 0);
export const district = (x: number, z: number): District => PLAN[near(BZ, z)][near(BX, x)];

// ---------- Obstáculos de la pista ----------
export interface Mark { x: number; z: number; ns: boolean }
/** Rompemuelles: cruzan toda la pista. ns = la pista va de norte a sur. */
export const BUMPS: Mark[] = [
  { x: -32, z: 0, ns: true }, { x: 32, z: -64, ns: true }, { x: 32, z: 64, ns: true }, { x: -96, z: 40, ns: true }, { x: 96, z: 0, ns: true }, { x: 224, z: -64, ns: true }, { x: 288, z: 64, ns: true }, { x: 224, z: 128, ns: true }, { x: -32, z: 128, ns: true }, { x: 96, z: -128, ns: true },
  { x: 0, z: -32, ns: false }, { x: 64, z: 32, ns: false }, { x: -64, z: 32, ns: false }, { x: 0, z: 96, ns: false }, { x: 40, z: -96, ns: false }, { x: 192, z: 32, ns: false }, { x: 128, z: -96, ns: false }, { x: 256, z: -32, ns: false }, { x: 192, z: 96, ns: false },
];
/** Rampas de obra al centro de la pista: suben y bajan por los dos lados. */
export const RAMP = { w: 1.25, l: 3.6, h: 1.15 };
export const RAMPS: Mark[] = [
  { x: 32, z: 8, ns: true }, { x: -96, z: -64, ns: true }, { x: -96, z: 110, ns: true }, { x: -32, z: -74, ns: true }, { x: -32, z: 64, ns: true }, { x: 96, z: 70, ns: true }, { x: 96, z: -60, ns: true }, { x: 224, z: 0, ns: true }, { x: 288, z: -64, ns: true }, { x: 224, z: -128, ns: true },
  { x: 64, z: -32, ns: false }, { x: -14, z: 32, ns: false }, { x: 64, z: 96, ns: false }, { x: 128, z: 32, ns: false }, { x: 192, z: -32, ns: false }, { x: 0, z: -96, ns: false }, { x: 192, z: -160, ns: false }, { x: 64, z: 160, ns: false }, { x: 256, z: 96, ns: false },
];
/** Altura de la rampa en ese punto, o 0. */
export function rampY(x: number, z: number) {
  for (const r of RAMPS) { const l = Math.abs(r.ns ? z - r.z : x - r.x), w = Math.abs(r.ns ? x - r.x : z - r.z); if (l < RAMP.l && w < RAMP.w) return RAMP.h * (1 - l / RAMP.l); }
  return 0;
}
/** Huecos de la pista: x, z, radio. */
export const HOLES: [number, number, number][] = (() => {
  const r = rng(404), out: [number, number, number][] = [];
  const put = (ns: boolean, p: number, c: number) => {
    for (let k = 0; k < 2; k++) {
      const side = r() < 0.5 ? 1 : -1, t = c + (k ? 1 : -1) * (6 + r() * 11), o = p + side * (1.9 + r() * 2.4), q = 0.5 + r() * 0.35, x = ns ? o : t, z = ns ? t : o;
      if (r() < 0.5 && !RAMPS.some((a) => Math.hypot(a.x - x, a.z - z) < 7)) out.push([x, z, q]);
    }
  };
  for (const p of RX) for (const c of BZ) put(true, p, c); for (const p of RZ) for (const c of BX) put(false, p, c);
  return out;
})();

/** Altura del suelo: la pista está un poco más abajo que la vereda. */
export function groundY(x: number, z: number) {
  if (x < X0 || x > X1 || z < Z0 || z > Z1) return 0;
  const mx = (((x + 64) % 64) + 96) % 64 - 32, mz = (((z + 64) % 64) + 96) % 64 - 32; // distancia al centro de la manzana
  return Math.abs(mx) < 26 && Math.abs(mz) < 26 ? 0 : -0.12;
}
export const onRoad = (x: number, z: number) => groundY(x, z) < 0;

// ---------- Rutas para el GPS y el tránsito ----------
type Node = [number, number];
export function route(ax: number, az: number, bx: number, bz: number): [number, number][] {
  // Cada punto se engancha a la pista más cercana y luego se busca el camino corto
  const cl = (v: number, a: number[]) => Math.max(a[0], Math.min(a[a.length - 1], v)), cell = (v: number, a: number[]) => Math.min(a.length - 2, Math.floor((v - a[0]) / 64));
  const snap = (x: number, z: number) => {
    const ix = near(RX, x), iz = near(RZ, z);
    if (Math.abs(RX[ix] - x) < Math.abs(RZ[iz] - z)) { const z2 = cl(z, RZ), k = cell(z2, RZ); return { p: [RX[ix], z2] as [number, number], ends: [[ix, k], [ix, k + 1]] as Node[] }; }
    const x2 = cl(x, RX), k = cell(x2, RX); return { p: [x2, RZ[iz]] as [number, number], ends: [[k, iz], [k + 1, iz]] as Node[] };
  };
  const A = snap(ax, az), B = snap(bx, bz), man = (p: number[], q: number[]) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
  if (A.ends.join() === B.ends.join()) return [A.p, B.p];
  let best: [number, number][] = [], bd = 1e9;
  for (const s of A.ends) for (const e of B.ends) {
    const P = (n: Node): [number, number] => [RX[n[0]], RZ[n[1]]], d = man(A.p, P(s)) + man(P(s), P(e)) + man(P(e), B.p);
    if (d < bd - 0.01) { bd = d; const mid: Node = Math.abs(B.p[0] - RX[e[0]]) > 0.1 ? [s[0], e[1]] : [e[0], s[1]]; best = [A.p, P(s), P(mid), P(e), B.p]; }
  }
  return best.filter((p, i) => !i || man(p, best[i - 1]) > 0.5);
}
export const pathLen = (p: [number, number][]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
