// Autos dibujados con código y choque de círculos contra cajas.
import * as THREE from 'three';
import { TOUCH } from '../device';
import { Builder, mergeGeometries, paint, type Box } from '../world/builder';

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

/** Menos caras en celular: de lejos no se nota y corre fluido. */
const D = (pc: number, cel: number) => (TOUCH ? cel : pc);
type P3 = [number, number, number];
/** Superficie suave a partir de una malla de puntos (filas por columnas). */
export function skin(rows: P3[][], color: string, flip = false) {
  const n = rows[0].length, pos: number[] = [], idx: number[] = [];
  for (const r of rows) for (const p of r) pos.push(...p);
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  // Las puntas cerradas quedan sin normal: apuntan hacia afuera a lo largo del eje
  const q = g.attributes.normal; for (let i = 0; i < q.count; i++) if (Math.hypot(q.getX(i), q.getY(i), q.getZ(i)) < 0.5) q.setXYZ(i, 0, 0, i < q.count / 2 === rows[0][0][2] < rows[rows.length - 1][0][2] ? -1 : 1);
  return paint(g, color);
}
/** Curva suave que pasa por puntos [z, valor] ordenados de menor a mayor. */
const curve = (k: [number, number][]) => (z: number) => {
  let i = 0; while (i < k.length - 2 && k[i + 1][0] < z) i++; const [a, b] = [k[i], k[i + 1]], t = THREE.MathUtils.clamp((z - a[0]) / (b[0] - a[0]), 0, 1), m = (j: number) => { const q = k[Math.max(0, j - 1)], r = k[Math.min(k.length - 1, j + 1)]; return (r[1] - q[1]) / (r[0] - q[0]); }, d = b[0] - a[0], t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * d * m(i) + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * d * m(i + 1);
};

export interface CarGeo { paint: THREE.BufferGeometry; dark: THREE.BufferGeometry; lights: THREE.BufferGeometry; spec: Spec }

/** Plástico negro, caucho, vidrio y cromo: el material de los vehículos los reconoce por el color. */
const PLAS = '#1b1c1f', GLASS = '#14212c', CHROME = '#c9ced4';
/** Corte del costado, de abajo al medio hasta arriba al medio: [ancho, alto]. */
const SIDE: [number, number][] = [[0, 0], [0.84, 0], [0.94, 0.05], [0.985, 0.2], [0.995, 0.42], [1, 0.62], [0.985, 0.72], [0.972, 0.84], [0.93, 0.94], [0.84, 0.985], [0.6, 1.005], [0.3, 1.02], [0, 1.025]];

export function carGeometry(type: CarType, color: string, o: { taxi?: boolean; combi?: string; police?: boolean } = {}): CarGeo {
  const s = SPEC[type], F = s.L / 2, r = s.wheel + 0.055, W = s.W / 2, smooth = THREE.MathUtils.smoothstep;
  /** Cuánto se angosta el auto hacia las puntas, visto desde arriba. */
  const plan = (z: number) => { const q = Math.min(1, Math.abs(z) / F); return 1 - 0.07 * q ** 3 - 0.12 * smooth(q, 0.88, 1) ** 2; };
  const top = curve([[-F, s.tail - 0.1], [-F + 0.16, s.tail], [s.rw[0], s.belt], [(s.rw[0] + s.ws[0]) / 2, s.belt - 0.01], [s.ws[0], s.belt], [(s.ws[0] + F) / 2 + 0.1, (s.hood + s.nose) / 2 + 0.035], [F - 0.14, s.nose + 0.02], [F, s.nose - 0.09]]);
  const low = curve([[-F, 0.34], [-F + 0.4, 0.23], [0, 0.2], [F - 0.4, 0.21], [F, 0.27]]);
  const pt: THREE.BufferGeometry[] = [], dk: THREE.BufferGeometry[] = [], li: THREE.BufferGeometry[] = [];

  // Carrocería: una sola piel curva de punta a punta
  const ring = (z: number, k = 1, dz = 0): P3[] => { const w = W * plan(z) * k, a = low(z), b = top(z), m = (a + b) / 2, half: P3[] = SIDE.map(([x, y]) => [x * w, m + (a + (b - a) * y - m) * (k < 1 ? k + 0.03 : 1), z + dz - (dz ? Math.sign(z) * 0.05 * (x * x) : 0)]); return [...half.map(([x, y, q]) => [-x, y, q] as P3).reverse(), ...half.slice(1)]; };
  // La vuelta empieza arriba, baja por la izquierda, pasa por abajo y sube por la derecha
  const rows: P3[][] = [], N = D(34, 18); rows.push(ring(-F, 0.02, -0.05), ring(-F, 0.9, -0.05)); for (let i = 0; i <= N; i++) { const t = i / N, z = -F * Math.cos(Math.PI * t) * 0.35 + (-F + 2 * F * t) * 0.65; rows.push(ring(z)); } rows.push(ring(F, 0.9, 0.05), ring(F, 0.02, 0.05));
  pt.push(skin(rows, color));

  // Cabina: techo, parantes y caída de los costados en otra piel
  const cw = W - 0.055, H = s.H, B = s.belt, wide = (y: number, z: number) => cw * plan(z) * (1 - 0.18 * Math.max(0, (y - B) / (H - B)) ** 1.25);
  const line = new THREE.CatmullRomCurve3([[s.ws[0] + 0.05, B - 0.06], [THREE.MathUtils.lerp(s.ws[0], s.ws[1], 0.5), (B + H) / 2 + 0.01], [s.ws[1] + 0.06, H - 0.06], [s.ws[1] - 0.2, H], [(s.ws[1] + s.rw[1]) / 2, H + 0.025], [s.rw[1] + 0.22, H - 0.005], [s.rw[1] - 0.02, H - 0.075], [THREE.MathUtils.lerp(s.rw[0], s.rw[1], 0.5), (B + H) / 2], [s.rw[0] - 0.05, B - 0.06]].map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
  const roof = o.taxi ? '#f6f6f2' : color, cab: P3[][] = []; for (let i = 0; i <= D(30, 18); i++) {
    const { y, z } = line.getPoint(i / D(30, 18)), q = Math.max(0, Math.min(1, (y - B) / 0.16)), e = 0.05 * q, half: P3[] = [[wide(B - 0.06, z), B - 0.06, z], [wide(B + (y - B) * 0.5, z), B - 0.06 + (y - B + 0.06) * 0.5, z], [wide(y - e, z), y - e * 1.2, z], [wide(y, z) - e * 0.35, y - e * 0.45, z], [wide(y, z) - e * 1.4, y, z], [wide(y, z) * 0.5, y + 0.022 * q, z], [0, y + 0.03 * q, z]];
    cab.push([...half, ...half.slice(0, -1).reverse().map(([x, a, b]) => [-x, a, b] as P3)]);
  }
  pt.push(skin(cab, roof, true));

  // Lunas pegadas a la cabina, con su jebe
  const y0 = B + 0.03, y1 = H - 0.115, midB = (s.ws[0] + s.rw[0]) / 2 - 0.12, lin = THREE.MathUtils.lerp;
  const at = (a: [number, number], y: number) => lin(a[0], a[1], (y - B) / (H - B));
  const patch = (a0: number, a1: number, b0: number, b1: number, e: number, out: number, c: string) => { for (const k of [1, -1]) { const g: P3[][] = []; for (let i = 0; i <= D(5, 2); i++) { const v = i / D(5, 2), y = lin(y0 - e, y1 + e, v), row: P3[] = []; for (let j = 0; j <= D(4, 2); j++) { const z = lin(lin(a0 - e, a1 - e, v), lin(b0 + e, b1 + e, v), j / D(4, 2)); row.push([k * (wide(y, z) + out), y, z]); } g.push(row); } dk.push(skin(g, c, k > 0)); } };
  const win = (a0: number, a1: number, b0: number, b1: number) => { patch(a0, a1, b0, b1, 0.022, 0.006, PLAS); patch(a0, a1, b0, b1, 0, 0.011, GLASS); };
  const f0 = at(s.ws, y0) - 0.17, f1 = at(s.ws, y1) - 0.15, b0 = at(s.rw, y0) + 0.2, b1 = at(s.rw, y1) + 0.18;
  if (type === 'van') { win(midB + 0.9, midB + 0.9, f0, f1); if (o.combi) for (let i = 0; i < 3; i++) win(midB + 0.82 - (i + 1) * 0.98, midB + 0.82 - (i + 1) * 0.98, midB + 0.74 - i * 0.98, midB + 0.74 - i * 0.98); }
  else { win(midB + 0.05, midB + 0.05, f0, f1); win(b0, b1, midB - 0.05, midB - 0.05); }
  const pane = (t0: number, t1: number, inset: number, out: number, c: string) => { const g: P3[][] = []; for (let i = 0; i <= 6; i++) { const t = lin(t0, t1, i / 6), p = line.getPoint(t), d = line.getTangent(t), w = wide(p.y, p.z) - inset, row: P3[] = []; for (let j = -4; j <= 4; j++) { const v = j / 4; row.push([v * w, p.y - d.z * out + 0.022 * (1 - v * v) * -d.z, p.z + d.y * out + 0.022 * (1 - v * v) * d.y]); } g.push(row); } dk.push(skin(g, c)); };
  pane(0.045, 0.215, 0.05, 0.007, PLAS); pane(0.055, 0.205, 0.075, 0.012, GLASS); pane(0.8, 0.95, 0.07, 0.007, PLAS); pane(0.812, 0.94, 0.1, 0.012, GLASS);

  // Piezas que siguen la curva de la trompa y de la cola
  // Perfil real de la punta: cuánto se retira la carrocería a cada lado del centro
  const tip = (a: number) => { if (a <= 0.73) return -0.055 * a * a; if (a <= 0.81) return lin(-0.03, -0.05, (a - 0.73) / 0.08); let lo = 0, hi = F; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (plan(m) > a) lo = m; else hi = m; } return Math.max(-0.5, lo - F - 0.05); };
  const bent = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => { const g = new THREE.BoxGeometry(w, h, d, D(14, 5), 1, 1), p = g.attributes.position; g.translate(x, y, z); for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sign(z) * (tip(Math.min(0.94, Math.abs(p.getX(i)) / W)) + 0.012)); g.computeVertexNormals(); return paint(ix(g), c); };
  const N0 = s.nose, T0 = s.tail, w = s.W * 0.9, high = type === 'suv' || type === 'van';
  dk.push(bent(w * 0.98, 0.15, 0.09, 0, 0.32, F + 0.02, high ? PLAS : color), bent(w * 0.7, 0.07, 0.05, 0, 0.27, F + 0.05, '#0b0c0e'), bent(w * 0.62, 0.11, 0.05, 0, N0 - 0.17, F + 0.055, '#101113'), bent(w * 0.5, 0.012, 0.03, 0, N0 - 0.13, F + 0.075, CHROME), bent(w * 0.5, 0.012, 0.03, 0, N0 - 0.17, F + 0.077, CHROME), bent(w * 0.5, 0.012, 0.03, 0, N0 - 0.21, F + 0.075, CHROME));
  dk.push(bent(w * 0.98, 0.16, 0.08, 0, 0.42, -F - 0.045, high ? PLAS : color), bent(0.46, 0.13, 0.03, 0, 0.36, F + 0.09, '#f7f6ee'), bent(0.46, 0.13, 0.03, 0, type === 'van' ? 0.62 : 0.6, -F - 0.055, '#f7f6ee')); for (const z of [F + 0.121, -F - 0.086]) for (let i = 0; i < 6; i++) if (i !== 3) dk.push(box3(0.034, 0.062, 0.004, -0.165 + i * 0.062, z > 0 ? 0.355 : type === 'van' ? 0.615 : 0.595, z, '#15161a'));
  dk.push(box3(s.W - 0.16, 0.1, s.axF - s.axR, 0, 0.2, (s.axF + s.axR) / 2, '#121315')); { const e = new THREE.CylinderGeometry(0.035, 0.035, 0.2, 10); e.rotateX(Math.PI / 2); e.translate(-W * 0.55, 0.27, -F - 0.02); dk.push(paint(ix(e), CHROME)); const m = new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14); m.rotateX(Math.PI / 2); m.translate(0, N0 - 0.17, F + 0.09); dk.push(paint(ix(m), CHROME)); }
  for (const k of [1, -1]) {
    const side = (h: number, l: number, y: number, z: number, c: string, out = 0.004) => dk.push(box3(0.012, h, l, k * (W * plan(z) * 0.995 + out), y, z, c));
    // Espejo con brazo y luna
    { const m = new THREE.SphereGeometry(1, 12, 8); m.scale(0.1, 0.075, 0.055); m.translate(k * (W + 0.07), B + 0.1, s.ws[0] - 0.36); pt.push(paint(ix(m), color)); dk.push(box3(0.12, 0.09, 0.012, k * (W + 0.07), B + 0.1, s.ws[0] - 0.412, CHROME), box3(0.1, 0.03, 0.05, k * (W - 0.03), B + 0.05, s.ws[0] - 0.36, PLAS)); }
    for (const z of [midB + 0.2, midB - 0.92]) if (type !== 'sport' || z > midB) side(0.028, 0.16, B - 0.12, z, high ? PLAS : CHROME, 0.014);
    // Juntas de puertas y zócalo
    for (const z of [midB, s.ws[0] - 0.26, ...(type === 'van' || type === 'sport' ? [] : [s.rw[0] + 0.62])]) side(B - 0.36, 0.011, (B + 0.27) / 2 + 0.02, z, '#0b0c0e', -0.003);
    side(high ? 0.13 : 0.07, s.axF - s.axR - r * 2 - 0.02, 0.27, (s.axF + s.axR) / 2, PLAS, 0.006);
    // Guardabarros: hueco negro y labio pintado
    for (const z of [s.axF, s.axR]) { const h = new THREE.Shape(); h.absarc(0, 0, r, -0.32, Math.PI + 0.32, false); const g = new THREE.ShapeGeometry(h, D(18, 9)); g.rotateY((k * Math.PI) / 2); g.translate(k * (W * plan(z) + 0.004), s.wheel, z); dk.push(paint(ix(g), '#08090a')); const t = new THREE.TorusGeometry(r + 0.012, 0.026, D(6, 3), D(20, 10), Math.PI + 0.5); t.rotateZ(-0.25); t.scale(1, 1, 0.9); t.rotateY((k * Math.PI) / 2); t.translate(k * (W * plan(z) - 0.004), s.wheel, z); (high ? dk : pt).push(paint(ix(t), high ? PLAS : color)); }
    // Faros: caja oscura, óptica y direccional
    const hx = k * (w / 2 - 0.2); dk.push(bent(0.42, 0.14, 0.09, hx, N0 - 0.115, F + 0.022, '#0c0d0f')); li.push(bent(0.19, 0.1, 0.05, hx - k * 0.06, N0 - 0.115, F + 0.055, '#fff6da'), bent(0.36, 0.014, 0.05, hx, N0 - 0.178, F + 0.052, '#ffffff')); li.push(bent(0.07, 0.07, 0.05, hx + k * 0.13, N0 - 0.115, F + 0.055, '#ff9d2e'));
    const ty = type === 'van' ? 0.95 : T0 - 0.2, th = type === 'van' ? 0.42 : 0.17, tw = type === 'van' ? 0.16 : 0.34; dk.push(bent(tw + 0.04, th + 0.03, 0.07, k * (w / 2 - tw / 2 - 0.02), ty, -F - 0.025, '#2a0709')); li.push(bent(tw, th * 0.6, 0.06, k * (w / 2 - tw / 2 - 0.02), ty + th * 0.17, -F - 0.045, '#d8202a'), bent(tw * 0.5, th * 0.26, 0.06, k * (w / 2 - tw / 2 - 0.02), ty - th * 0.3, -F - 0.045, '#ff9d2e'));
    // Plumillas
    const pb = line.getPoint(0.05), q = box3(0.5, 0.012, 0.014, k * 0.3, 0, 0, '#0e0f11'); q.rotateZ(0.12); q.translate(0, pb.y + 0.05, pb.z + 0.02); dk.push(q);
    if (type === 'suv') dk.push(box3(0.035, 0.03, 1.7, k * (W - 0.32), H + 0.055, -0.55, CHROME));
  }
  { const a = new THREE.CylinderGeometry(0.004, 0.008, 0.42, 5); a.rotateX(-0.5); a.translate(0.2, H + 0.16, s.rw[1] + 0.1); dk.push(paint(ix(a), '#111214')); }
  if (o.taxi) { dk.push(box3(0.5, 0.05, 0.2, 0, H + 0.045, -0.35, PLAS)); li.push(box3(0.46, 0.14, 0.15, 0, H + 0.13, -0.35, '#ffe16a')); for (let i = -9; i < 9; i++) for (const k of [1, -1]) dk.push(box3(0.01, 0.055, 0.09, k * (W + 0.004), 0.63 + (i & 1) * 0.055, i * 0.09 - 0.05, '#0e0f11')); }
  // Combi: franjas de colores, letrero en el techo y parachoques cromado
  if (o.combi) {
    for (const k of [1, -1]) { pt.push(box3(0.014, 0.2, 3.9, k * (s.W / 2 + 0.004), 0.82, 0, o.combi), box3(0.014, 0.08, 3.9, k * (s.W / 2 + 0.004), 0.64, 0, '#ffd23f')); }
    pt.push(box3(1.3, 0.24, 0.1, 0, s.H + 0.14, 0.7, o.combi), box3(1.1, 0.07, 0.02, 0, s.H + 0.17, 0.76, '#ffffff'), box3(0.7, 0.05, 0.02, 0, s.H + 0.06, 0.76, '#ffd23f'));
    dk.push(box3(1.7, 0.1, 0.1, 0, 0.32, F + 0.05, '#c9ccd0'), box3(1.3, 0.12, 1.6, 0, s.H + 0.06, -1.0, '#3a3f46'), box3(0.6, 0.3, 0.5, -0.2, s.H + 0.24, -1.2, '#8a5a35'), box3(0.5, 0.24, 0.6, 0.35, s.H + 0.22, -0.8, '#3f7f8c'));
  }
  if (o.police) {
    for (const k of [1, -1]) { pt.push(box3(0.014, 0.14, 2.9, k * (s.W / 2 + 0.004), 0.75, -0.05, '#1f6a3f'), box3(0.014, 0.03, 2.9, k * (s.W / 2 + 0.005), 0.655, -0.05, '#1f6a3f')); li.push(box3(0.42, 0.14, 0.24, k * 0.26, s.H + 0.13, -0.35, k > 0 ? '#ff2b2b' : '#2b62ff')); }
    dk.push(box3(1.14, 0.06, 0.3, 0, s.H + 0.05, -0.35, '#17191c'), box3(0.1, 0.15, 0.25, 0, s.H + 0.13, -0.35, '#c9ced4'));
  }
  if (type === 'sport') { dk.push(box3(1.5, 0.05, 0.3, 0, s.tail + 0.24, -F + 0.22, '#17191c')); for (const k of [1, -1]) dk.push(box3(0.05, 0.22, 0.14, k * 0.55, s.tail + 0.11, -F + 0.25, '#17191c')); }
  return { paint: mergeGeometries(pt, false)!, dark: mergeGeometries(dk, false)!, lights: mergeGeometries(li, false)!, spec: s };
}

export function wheelGeometry(rad: number, rim = '#c8ccd2') {
  const V = (l: [number, number][]) => l.map(([a, b]) => new THREE.Vector2(a * rad, b)), parts: THREE.BufferGeometry[] = [];
  // Llanta con hombro redondo, aro hundido y rayos
  parts.push(paint(ix(new THREE.LatheGeometry(V([[0.68, -0.1], [0.72, -0.115], [0.9, -0.118], [0.985, -0.09], [1, -0.05], [1, 0.05], [0.985, 0.09], [0.9, 0.118], [0.72, 0.115], [0.68, 0.1]]), D(26, 14))), '#151618'));
  for (const k of [1, -1]) {
    const f = new THREE.LatheGeometry(V([[0.7, 0.106], [0.66, 0.108], [0.62, 0.06], [0.3, 0.045], [0, 0.05]]), D(22, 10)), h = new THREE.CylinderGeometry(rad * 0.15, rad * 0.17, 0.03, D(12, 6)); if (k < 0) f.rotateX(Math.PI); parts.push(paint(ix(f), '#3a3d43')); const e = new THREE.TorusGeometry(rad * 0.665, 0.012, D(5, 3), D(26, 12)); e.rotateX(Math.PI / 2); e.translate(0, k * 0.106, 0); parts.push(paint(ix(e), rim)); h.translate(0, k * 0.085, 0); parts.push(paint(ix(h), rim));
    for (let i = 0; i < 5; i++) for (const q of [-0.13, 0.13]) { const g = new THREE.BoxGeometry(rad * 0.09, 0.03, rad * 0.56); g.translate(0, 0, rad * 0.37); g.rotateX(-k * 0.05); g.translate(0, k * 0.084, 0); g.rotateY((i * Math.PI * 2) / 5 + q); parts.push(paint(ix(g), rim)); }
  }
  for (const g of parts) for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n);
  const g = mergeGeometries(parts, false)!; g.rotateZ(Math.PI / 2); return g;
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
