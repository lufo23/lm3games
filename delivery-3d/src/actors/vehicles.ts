// Vehículos del tránsito limeño: autos, combis, buses, mototaxis y repartidores de otras apps.
import * as THREE from 'three';
import { TOUCH } from '../device';
import { mergeGeometries, paint } from '../world/builder';
import { mats } from '../world/materials';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { carGeometry, lightMat, skin, wheelGeometry, type CarType } from './car';
import { stillMoto } from './moto';

export interface Kind { solid: THREE.BufferGeometry; lights: THREE.BufferGeometry; L: number; W: number; H: number; cruise: number; /** Corre pegado al borde derecho del carril. */ side: number; type: 'auto' | 'combi' | 'bus' | 'mototaxi' | 'moto' }

const norm = (g: THREE.BufferGeometry) => { if (g.index) g = g.toNonIndexed(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.clearGroups(); return g; };
const join = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map(norm), false)!;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return paint(g, c); };
const rbox = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, r: number, seg = 3) => { const g = new RoundedBoxGeometry(w, h, d, TOUCH ? Math.min(seg, 1) : seg, r); g.translate(x, y, z); return paint(g, c); };
const arch = (rad: number, x: number, z: number) => { const g = new THREE.CylinderGeometry(rad, rad, 0.02, 20, 1, false, 0, Math.PI * 2); g.rotateZ(Math.PI / 2); g.translate(x, rad * 0.88, z); return paint(g, '#08090a'); };
const ball = (a: number, b: number, c: number, x: number, y: number, z: number, col: string, rx = 0) => { const g = new THREE.SphereGeometry(1, 12, 9); g.scale(a, b, c); if (rx) g.rotateX(rx); g.translate(x, y, z); return paint(g, col); };
const limb = (a: [number, number, number], b: [number, number, number], r: number, c: string) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CapsuleGeometry(r, A.distanceTo(B), 3, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return paint(g, c); };
const wheels = (rad: number, spots: [number, number][]) => { const w = wheelGeometry(rad); return spots.map(([x, z]) => { const g = w.clone(); g.translate(x, rad, z); return g; }); };

function car(t: CarType, c: string, o: { taxi?: boolean; combi?: string } = {}): Kind {
  const g = carGeometry(t, c, o), s = g.spec, W = s.W / 2 - 0.1;
  return { solid: join([g.paint, g.dark, ...wheels(s.wheel, [[W, s.axF], [-W, s.axF], [W, s.axR], [-W, s.axR]])]), lights: g.lights, L: s.L, W: s.W, H: s.H, cruise: o.combi ? 10.5 : 9.5, side: 0, type: o.combi ? 'combi' : 'auto' };
}
function bus(c: string, band: string): Kind {
  const L = 9.4, F = L / 2, G = '#14212c', K = '#1b1c1f', C = '#c9ced4', p = [rbox(2.4, 2.42, L, 0, 1.62, 0, c, 0.16, 4), box(2.2, 0.3, L - 0.3, 0, 0.36, 0, K)];
  // Franja, zócalo, lunas corridas con parantes, puertas, aire acondicionado y letreros
  for (const k of [1, -1]) {
    p.push(box(0.012, 0.42, L - 0.5, k * 1.205, 0.98, 0, band), box(0.012, 0.06, L - 0.5, k * 1.207, 1.25, 0, K), box(0.014, 0.92, L - 1.1, k * 1.206, 1.98, -0.1, K));
    for (let i = 0; i < 6; i++) p.push(box(0.016, 0.8, 1.16, k * 1.209, 1.98, -F + 1.12 + i * 1.3, G), box(0.018, 0.02, 1.16, k * 1.211, 2.16, -F + 1.12 + i * 1.3, C));
    for (const z of [F - 2, -F + 2.1]) p.push(arch(0.56, k * 1.2, z)); p.push(box(0.05, 0.05, 0.3, k * 1.22, 2.35, F + 0.1, K), rbox(0.14, 0.42, 0.1, k * 1.34, 2.1, F + 0.2, K, 0.04, 2), box(0.1, 0.34, 0.01, k * 1.34, 2.1, F + 0.148, C));
  }
  for (const z of [F - 0.72, -0.9]) { p.push(box(0.02, 2.05, 1.12, -1.21, 1.5, z, K)); for (const e of [-0.27, 0.27]) p.push(box(0.024, 1.8, 0.47, -1.213, 1.52, z + e, G), box(0.03, 1.2, 0.025, -1.225, 1.5, z + e * 0.35, '#ffd23f')); }
  p.push(rbox(2.2, 1.24, 0.1, 0, 1.92, F - 0.02, G, 0.05, 2), box(2.02, 0.36, 0.06, 0, 2.62, F - 0.02, K), box(1.5, 0.12, 0.03, 0, 2.62, F + 0.02, '#ffb020'), rbox(1.9, 0.84, 0.1, 0, 2.02, -F + 0.02, G, 0.05, 2), rbox(2.3, 0.34, 0.18, 0, 0.5, F, K, 0.06, 2), rbox(2.3, 0.34, 0.18, 0, 0.5, -F, K, 0.06, 2), box(1.1, 0.16, 0.04, 0, 0.92, F + 0.01, K), box(0.5, 0.14, 0.03, 0, 0.5, F + 0.1, '#f7f6ee'), box(1.3, 0.5, 0.03, 0, 1.1, -F - 0.01, K));
  for (let i = 0; i < 5; i++) p.push(box(1.24, 0.03, 0.03, 0, 0.94 + i * 0.09, -F - 0.03, '#3a3d43')); for (const k of [-0.42, 0.42]) { const g = box(0.75, 0.014, 0.014, k, 0, 0, K); g.rotateZ(0.14); g.translate(0, 1.4, F + 0.045); p.push(g); }
  p.push(rbox(1.7, 0.24, 2.4, 0, 2.92, -1.4, '#d9dde0', 0.08, 2), box(1.4, 0.03, 2, 0, 3.04, -1.4, '#8b9096'), ...wheels(0.46, [[1.09, F - 2], [-1.09, F - 2], [1.09, -F + 2.1], [-1.09, -F + 2.1]]));
  const l: THREE.BufferGeometry[] = []; for (const k of [1, -1]) { l.push(rbox(0.38, 0.2, 0.06, k * 0.86, 0.92, F + 0.02, '#fff6da', 0.025, 2), rbox(0.12, 0.16, 0.06, k * 1.1, 0.92, F, '#ff9d2e', 0.02, 2), rbox(0.2, 0.62, 0.05, k * 1.04, 1.12, -F - 0.0, '#d8202a', 0.02, 2), box(0.18, 0.12, 0.06, k * 1.04, 0.74, -F, '#ff9d2e'), box(0.12, 0.05, 0.04, k * 0.9, 2.78, F - 0.06, '#ff9d2e')); } return { solid: join(p), lights: join(l), L, W: 2.4, H: 2.95, cruise: 8, side: 0, type: 'bus' };
}
function mototaxi(c: string, roof: string): Kind {
  const K = '#1b1c1f', G = '#14212c', C = '#c9ced4', p = [rbox(1.26, 0.6, 1.3, 0, 0.6, -0.6, c, 0.1), rbox(1.36, 0.12, 2, 0, 1.8, -0.4, roof, 0.05), rbox(1.05, 0.14, 0.42, 0, 0.93, -0.8, '#5a1f2a', 0.05), rbox(1.05, 0.46, 0.12, 0, 1.18, -1.05, '#5a1f2a', 0.05), box(1.28, 0.08, 1.2, 0, 0.72, -0.6, '#ffffff'), box(1.02, 0.5, 0.012, 0, 1.45, -1.24, G)];
  // Trompa curva, tablero, parabrisas con marco, toldo, tubos y luces altas
  { const half = (z: number, w: number, y0: number, y1: number): [number, number, number][] => Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (i / 10), e = (v: number) => Math.sign(v) * Math.abs(v) ** 0.6; return [e(Math.cos(a)) * w, y0 + e(Math.sin(a)) * (y1 - y0), z]; }); p.push(skin([half(0.1, 0.56, 0.36, 0.62), half(0.35, 0.56, 0.36, 0.86), half(0.62, 0.5, 0.4, 1.02), half(0.82, 0.36, 0.46, 1.0), half(0.98, 0.2, 0.56, 0.9), half(1.02, 0.02, 0.7, 0.75)], c)); }
  p.push(box(1.12, 0.04, 0.035, 0, 1.03, 0.6, K), box(1.0, 0.04, 0.035, 0, 1.72, 0.44, K), box(0.7, 0.05, 0.05, 0, 1.0, 0.56, K), box(1.16, 0.05, 1.7, 0, 0.3, -0.2, K), box(0.9, 0.012, 0.09, 0, 1.4, 0.525, '#ff2e88'));
  for (const k of [1, -1]) { p.push(box(0.035, 0.74, 0.035, k * 0.54, 1.38, 0.52, C, -0.23), box(0.035, 1.1, 0.035, k * 0.6, 1.25, 0.05, C), box(0.035, 1.1, 0.035, k * 0.6, 1.25, -1.2, C), box(0.03, 0.03, 1.3, k * 0.61, 1.05, -0.56, C), box(0.02, 0.32, 1.22, k * 0.63, 1.58, -0.58, roof), arch(0.33, k * 0.632, -0.75), box(0.03, 0.03, 0.1, k * 0.6, 1.35, 0.6, K), rbox(0.05, 0.13, 0.09, k * 0.68, 1.38, 0.62, K, 0.02, 2)); }
  { const f = new THREE.TorusGeometry(0.31, 0.05, 6, 14, 2.2); f.scale(1, 1, 1.5); f.rotateY(-Math.PI / 2); f.rotateX(-0.35); f.translate(0, 0.27, 1.0); p.push(paint(f, c)); for (const k of [1, -1]) p.push(limb([k * 0.09, 0.8, 0.8], [k * 0.09, 0.28, 1.0], 0.022, C)); }
  // Chofer
  p.push(ball(0.2, 0.32, 0.17, 0, 1.12, 0.02, '#3a6ea8'), ball(0.14, 0.17, 0.15, 0, 1.55, 0.04, '#b57b50'), ball(0.15, 0.09, 0.16, 0, 1.66, 0.02, '#17101f'), limb([0.2, 1.25, 0.05], [0.28, 1.02, 0.62], 0.05, '#b57b50'), limb([-0.2, 1.25, 0.05], [-0.28, 1.02, 0.62], 0.05, '#b57b50'));
  p.push(...wheels(0.27, [[0.58, -0.75], [-0.58, -0.75], [0, 1.0]]));
  const l = [ball(0.1, 0.1, 0.05, 0, 0.82, 1.0, '#fff6da'), ball(0.045, 0.045, 0.03, 0.3, 0.88, 0.9, '#ff9d2e'), ball(0.045, 0.045, 0.03, -0.3, 0.88, 0.9, '#ff9d2e'), ...[-0.4, -0.13, 0.13, 0.4].map((x) => ball(0.05, 0.05, 0.03, x, 1.9, 0.58, '#fff6da'))]; for (const k of [1, -1]) l.push(box(0.14, 0.12, 0.04, k * 0.5, 0.6, -1.24, '#d8202a')); return { solid: join(p), lights: join(l), L: 2.6, W: 1.35, H: 1.85, cruise: 7.5, side: 0.9, type: 'mototaxi' };
}
/** Repartidor de otra app (marcas inventadas): mismo apuro, otro color. */
export function rival(level: number, moto: string, app: string, ink: string): Kind {
  const m = stillMoto(level, moto), S = '#b57b50', J = '#33415e', p = [m.solid];
  p.push(ball(0.19, 0.31, 0.15, 0, 1.2, -0.16, app, 0.22), ball(0.17, 0.13, 0.17, 0, 0.93, -0.28, J), ball(0.12, 0.15, 0.13, 0, 1.6, -0.02, S), ball(0.17, 0.15, 0.18, 0, 1.66, -0.04, app), box(0.46, 0.48, 0.42, 0, 1.24, -0.55, app), box(0.47, 0.09, 0.43, 0, 1.24, -0.55, ink), box(0.24, 0.18, 0.01, 0, 1.36, -0.765, ink));
  for (const k of [1, -1]) p.push(limb([k * 0.19, 1.38, -0.12], [k * 0.27, 1.14, 0.06], 0.052, app), limb([k * 0.27, 1.14, 0.06], [k * 0.31, 1.03, 0.25], 0.045, S), limb([k * 0.1, 0.92, -0.26], [k * 0.17, 0.82, 0.12], 0.075, J), limb([k * 0.17, 0.82, 0.12], [k * 0.16, 0.4, -0.02], 0.06, J), box(0.1, 0.09, 0.24, k * 0.16, 0.34, 0.03, '#f2f2f2'));
  return { solid: join(p), lights: m.lights, L: 1.95, W: 0.7, H: 1.8, cruise: 12.5, side: 1.9, type: 'moto' };
}

/** Un catálogo compartido: muchos vehículos, pocas geometrías. */
export function kinds(): Kind[] {
  const taxi = car('sedan', '#ffd23f', { taxi: true }), cR = car('van', '#ffffff', { combi: '#d8302a' }), cG = car('van', '#f4f1e4', { combi: '#1f8a4c' }), bA = bus('#2f6fd1', '#ffffff'), mR = mototaxi('#d8302a', '#17101f'), y = rival(1, '#f2f2f2', '#ff9d1e', '#17101f');
  return [taxi, cR, y, bA, car('hatch', '#ffffff'), mR, rival(0, '#3a3f46', '#1fb5a8', '#ffffff'), cG, car('suv', '#2f6fb0'), taxi, bus('#d3302a', '#ffd23f'), mototaxi('#2f7fd1', '#ffd23f'), car('sedan', '#c8402f'), y, cR, car('hatch', '#3aa676'), taxi, bA, mR, car('suv', '#3a3f46')];
}
export const vehicleMesh = (k: Kind) => { const g = new THREE.Group(), b = new THREE.Mesh(k.solid, mats.gloss); b.castShadow = b.receiveShadow = true; g.add(b, new THREE.Mesh(k.lights, lightMat)); return g; };
