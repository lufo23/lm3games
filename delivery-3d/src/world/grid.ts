// El plano de la ciudad: pistas, manzanas, distritos, obstáculos de la pista y rutas del GPS.
import { rng } from './builder';
import { COSTA_RAMPS, costaH, costaP, enCosta } from './costa';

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
/** Óvalo de Miraflores: isla redonda en vez de semáforo. Se rodea por la derecha. */
export const OVALO = { x: -32, z: -32, isle: 4.6, lane: 8.3, out: 12 };
const isOvalo = (i: number, j: number) => RX[i] === OVALO.x && RZ[j] === OVALO.z;
/** Hay semáforo en todos los cruces menos en el óvalo y en las cuatro esquinas de la ciudad. */
export const hasSignal = (i: number, j: number) => inGrid(i, j) && !isOvalo(i, j) && !((i === 0 || i === NI - 1) && (j === 0 || j === NJ - 1));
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
const CR = COSTA_RAMPS.map(([s, lat]) => { const [x, z] = costaP(s, lat), h = costaH(s); return { x, z, fx: Math.sin(h), fz: Math.cos(h) }; });
/** Altura de la rampa en ese punto, o 0. */
export function rampY(x: number, z: number) {
  if (enCosta(x)) { for (const r of CR) { const dx = x - r.x, dz = z - r.z, l = Math.abs(dx * r.fx + dz * r.fz), w = Math.abs(dx * r.fz - dz * r.fx); if (l < RAMP.l && w < RAMP.w) return RAMP.h * (1 - l / RAMP.l); } return 0; }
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

// ---------- Relieve ----------
/** Bajada de los Baños: la quebrada que pasa por debajo del Puente de los Suspiros. */
export const BAJADA = { x: -64, z: -128, half: 20, w: 4.5, depth: 3.3, deckW: 1.75, deckL: 5.2 };
/** Cerro San Cristóbal: una pista que sube en espiral hasta el mirador. */
export const CERRO = { x: 256, z: 128, R: 21.4, r0: 19, pitch: 7.2, a0: Math.PI * 1.11, U: Math.PI * 2.7, top: 7.1, h: 12, half: 1.95 };
const TAU = Math.PI * 2;
export const cerroR = (u: number) => CERRO.r0 - (CERRO.pitch * u) / TAU;
export const cerroH = (u: number) => CERRO.h * Math.max(0, Math.min(1, (u - 0.25) / (CERRO.U - 0.45)));
export const cerroP = (u: number, r = cerroR(u)): [number, number] => [CERRO.x + Math.cos(CERRO.a0 - u) * r, CERRO.z + Math.sin(CERRO.a0 - u) * r];
export const inCerro = (x: number, z: number) => Math.hypot(x - CERRO.x, z - CERRO.z) < CERRO.R;
/** Vuelta de la espiral más cercana a un punto del cerro. gate: por ahí se entra al mirador. */
function lap(x: number, z: number) {
  const dx = x - CERRO.x, dz = z - CERRO.z, r = Math.hypot(dx, dz), a = (((CERRO.a0 - Math.atan2(dz, dx)) % TAU) + TAU) % TAU; let u = a, d = 1e9, gate = false;
  for (const q of [a - TAU, a, a + TAU]) { if (q < -0.35 || q > CERRO.U + 0.25) continue; const e = r - cerroR(q); if (q > CERRO.U - 0.55) gate = true; if (Math.abs(e) < Math.abs(d)) { d = e; u = q; } }
  return { r, u, d, gate, nx: dx / (r || 1), nz: dz / (r || 1) };
}
/** Los muros del cerro: devuelve hacia dónde y cuánto empujar, o null si se puede pasar. */
export function cerroWall(x: number, z: number): { nx: number; nz: number; d: number } | null {
  if (!inCerro(x, z)) return null; const q = lap(x, z), H = CERRO.half, T = CERRO.top - 0.5, inn = (d: number) => ({ nx: -q.nx, nz: -q.nz, d }), out = (d: number) => ({ nx: q.nx, nz: q.nz, d });
  if (q.r < T || Math.abs(q.d) <= H) return null;
  if (q.d > 0) { if (q.u < 0.5) return null; const e = q.d - H; return e > CERRO.R - q.r ? out(CERRO.R - q.r) : inn(e); }
  if (q.gate) return null; const e = -q.d - H; return q.r - T < e ? inn(q.r - T) : out(e);
}
function cerroY(x: number, z: number) { const q = lap(x, z); if (q.r < CERRO.top + 0.2) return CERRO.h; if (q.d > CERRO.half + 0.4 && q.u > 0.5 && CERRO.R - q.r < q.d - CERRO.half) return 0; return cerroH(q.u); }
/** Altura de los techos y la falda del cerro: por ahí se rebota al saltar la valla. */
export function techoY(x: number, z: number) {
  const q = lap(x, z), H = CERRO.half, gap = CERRO.pitch - H * 2; if (q.r < CERRO.top + 0.2) return CERRO.h; if (Math.abs(q.d) <= H) return cerroH(q.u);
  let lo: number, hi: number, t: number;
  if (q.d > 0) { hi = cerroH(q.u); const low = q.u - TAU > -0.35; lo = low ? cerroH(q.u - TAU) : 0; t = (q.d - H) / (low ? gap : Math.max(0.5, CERRO.R - q.r + q.d - H)); }
  else { lo = cerroH(q.u); const up = q.u + TAU < CERRO.U + 0.25; hi = up ? cerroH(q.u + TAU) : CERRO.h; t = 1 - (-q.d - H) / (up ? gap : Math.max(0.5, cerroR(q.u) - H - CERRO.top)); }
  return t < 0.5 ? lo + (hi - lo) * 0.98 : lo + (hi - lo) * 0.55;
}
/** Está sobre una casita y no sobre la pista ni el mirador. */
export const enTecho = (x: number, z: number) => { if (!inCerro(x, z)) return false; const q = lap(x, z); return q.r > CERRO.top + 0.2 && Math.abs(q.d) > CERRO.half && q.u > 0.5; };
export const inBajada = (x: number, z: number) => Math.abs(x - BAJADA.x) < BAJADA.half && Math.abs(z - BAJADA.z) < BAJADA.w + 0.4;
export const onPuente = (x: number, z: number) => Math.abs(x - BAJADA.x) < BAJADA.deckW && Math.abs(z - BAJADA.z) < BAJADA.deckL;
/** Zonas donde el suelo tiene pendiente. */
export const relief = (x: number, z: number) => inCerro(x, z) || inBajada(x, z);
export const bajadaY = (x: number) => (-BAJADA.depth * (1 + Math.cos((Math.PI * (x - BAJADA.x)) / BAJADA.half))) / 2;

/** Pista o vereda, sin contar el relieve: la pista está un poco más abajo. */
function flat(x: number, z: number) {
  if (x < X0 || x > X1 || z < Z0 || z > Z1) return 0;
  const o = Math.hypot(x - OVALO.x, z - OVALO.z); if (o < OVALO.out) return o < OVALO.isle ? 0 : -0.12;
  const mx = (((x + 64) % 64) + 96) % 64 - 32, mz = (((z + 64) % 64) + 96) % 64 - 32; // distancia al centro de la manzana
  return Math.abs(mx) < 26 && Math.abs(mz) < 26 ? 0 : -0.12;
}
/** Altura del suelo. y es la altura de quien pregunta: sirve para saber si va sobre el puente o por debajo. */
export function groundY(x: number, z: number, y = 0) {
  if (enCosta(x)) return -0.12;
  if (inCerro(x, z)) return cerroY(x, z);
  if (y > -1 && onPuente(x, z)) return 0.12;
  return inBajada(x, z) ? bajadaY(x) : flat(x, z);
}
export const onRoad = (x: number, z: number) => flat(x, z) < 0;
/** Cuánto a la derecha de la ruta hay que manejar: en el óvalo y el cerro la ruta ya va por el carril. */
export const laneAt = (x: number, z: number) => (inCerro(x, z) || Math.hypot(x - CERRO.x + 26, z - CERRO.z + 16) < 9 || Math.hypot(x - OVALO.x, z - OVALO.z) < OVALO.out + 1 ? 0 : 3);
/** Nombre del lugar para el letrero: los famosos primero, si no el distrito. */
export function placeName(x: number, z: number): string {
  if (Math.hypot(x - OVALO.x, z - OVALO.z) < 17) return 'Óvalo de Miraflores'; if (Math.abs(x) < 27 && Math.abs(z) < 27) return 'Parque Kennedy';
  if (Math.abs(x - BAJADA.x) < 27 && Math.abs(z - BAJADA.z) < 27) return 'Puente de los Suspiros'; if (inCerro(x, z)) return 'Cerro San Cristóbal'; return district(x, z);
}

// ---------- Rutas para el GPS y el tránsito ----------
type Node = [number, number];
function streets(ax: number, az: number, bx: number, bz: number): [number, number][] {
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
/** Puntos de la espiral entre dos vueltas, de abajo hacia arriba o al revés. */
function spiral(u0: number, u1: number) { const n = Math.max(1, Math.ceil(Math.abs(u1 - u0) / 0.3)), p: [number, number][] = []; for (let i = 0; i <= n; i++) p.push(cerroP(u0 + ((u1 - u0) * i) / n)); return p; }
const GATE: [number, number] = [CERRO.x - 32, CERRO.z - 20], DOOR: [number, number] = [CERRO.x - 21.5, CERRO.z - 14.5];
const climb = (x: number, z: number) => { const q = lap(x, z); return q.r < CERRO.top ? CERRO.U : Math.max(0, q.u); };
/** Ruta del GPS: calles, la vuelta al óvalo y la subida al cerro. */
export function route(ax: number, az: number, bx: number, bz: number): [number, number][] {
  const a = inCerro(ax, az), b = inCerro(bx, bz); if (a && b) return spiral(climb(ax, az), climb(bx, bz));
  // Ya está en la entrada del cerro: que no lo mande de vuelta a la pista
  if (b && ax > CERRO.x - 31 && ax < CERRO.x - 12 && az > CERRO.z - 27 && az < CERRO.z - 3) return [[ax, az], ...spiral(0, climb(bx, bz))];
  let p = streets(...(a ? GATE : [ax, az]) as Node, ...(b ? GATE : [bx, bz]) as Node); if (a) p = [...(Math.hypot(ax - CERRO.x, az - CERRO.z) < CERRO.top ? [[ax, az], cerroP(CERRO.U + 0.1, CERRO.top - 1.4)] as Node[] : []), ...spiral(climb(ax, az), 0), DOOR, ...p]; if (b) p = [...p, DOOR, ...spiral(0, climb(bx, bz))];
  // Si la ruta pasa por el centro del óvalo, lo rodea
  const { x: ox, z: oz, lane, out } = OVALO;
  if (!a && Math.hypot(ax - ox, az - oz) < out + 2) { // ya está dentro: sigue la vuelta hasta su salida
    const k = p.findIndex(([x, z]) => Math.hypot(x - ox, z - oz) > out + 2); if (k < 0) return p; const dx = p[k][0] - ox, dz = p[k][1] - oz, L = Math.max(Math.abs(dx), Math.abs(dz)), ex = Math.round(dx / L), ez = Math.round(dz / L), a0 = Math.atan2(az - oz, ax - ox); let a1 = Math.atan2(ez, ex) + 0.35; while (a1 > a0) a1 -= TAU;
    const arc: [number, number][] = [], n = Math.ceil((a0 - a1) / 0.4); if (a0 - a1 < 5.4) for (let i = 1; i <= n; i++) { const q = a0 + ((a1 - a0) * i) / n; arc.push([ox + Math.cos(q) * lane, oz + Math.sin(q) * lane]); }
    return [[ax, az], ...arc, [ox + ex * (out + 2), oz + ez * (out + 2)], ...p.slice(k)];
  }
  for (let i = 1; i < p.length; i++) {
    const [x0, z0] = p[i - 1], [x1, z1] = p[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.1) continue; const dx = (x1 - x0) / L, dz = (z1 - z0) / L, t = (ox - x0) * dx + (oz - z0) * dz, corner = L - t < 0.1;
    if (Math.abs((ox - x0) * dz - (oz - z0) * dx) > 0.1 || t < out || t > L + 0.1) continue; let ex = dx, ez = dz, far = L - t;
    if (corner) { const n = p[i + 1]; if (!n) continue; far = Math.hypot(n[0] - ox, n[1] - oz); if (far < 0.1) continue; ex = (n[0] - ox) / far; ez = (n[1] - oz) / far; } if (far < out) continue;
    const a0 = Math.atan2(-dz, -dx) - 0.35; let a1 = Math.atan2(ez, ex) + 0.35; while (a1 > a0) a1 -= TAU; const n = Math.max(1, Math.ceil((a0 - a1) / 0.4)), arc: [number, number][] = [];
    for (let k = 0; k <= n; k++) { const q = a0 + ((a1 - a0) * k) / n; arc.push([ox + Math.cos(q) * lane, oz + Math.sin(q) * lane]); }
    p.splice(i, corner ? 1 : 0, [ox - dx * (out + 2), oz - dz * (out + 2)], ...arc, [ox + ex * (out + 2), oz + ez * (out + 2)]); break;
  }
  return p;
}
export const pathLen = (p: [number, number][]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
