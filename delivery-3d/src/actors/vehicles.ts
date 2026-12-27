// Vehículos del tránsito limeño: autos, combis, buses, mototaxis y repartidores de otras apps.
import * as THREE from 'three';
import { mergeGeometries, paint } from '../world/builder';
import { mats } from '../world/materials';
import { carGeometry, lightMat, wheelGeometry, type CarType } from './car';
import { stillMoto } from './moto';

export interface Kind { solid: THREE.BufferGeometry; lights: THREE.BufferGeometry; L: number; W: number; H: number; cruise: number; /** Corre pegado al borde derecho del carril. */ side: number; type: 'auto' | 'combi' | 'bus' | 'mototaxi' | 'moto' }

const norm = (g: THREE.BufferGeometry) => { if (g.index) g = g.toNonIndexed(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.clearGroups(); return g; };
const join = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map(norm), false)!;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return paint(g, c); };
const ball = (a: number, b: number, c: number, x: number, y: number, z: number, col: string, rx = 0) => { const g = new THREE.SphereGeometry(1, 12, 9); g.scale(a, b, c); if (rx) g.rotateX(rx); g.translate(x, y, z); return paint(g, col); };
const limb = (a: [number, number, number], b: [number, number, number], r: number, c: string) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CapsuleGeometry(r, A.distanceTo(B), 3, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return paint(g, c); };
const wheels = (rad: number, spots: [number, number][]) => { const w = wheelGeometry(rad); return spots.map(([x, z]) => { const g = w.clone(); g.translate(x, rad, z); return g; }); };

function car(t: CarType, c: string, o: { taxi?: boolean; combi?: string } = {}): Kind {
  const g = carGeometry(t, c, o), s = g.spec, W = s.W / 2 - 0.1;
  return { solid: join([g.paint, g.dark, ...wheels(s.wheel, [[W, s.axF], [-W, s.axF], [W, s.axR], [-W, s.axR]])]), lights: g.lights, L: s.L, W: s.W, H: s.H, cruise: o.combi ? 10.5 : 9.5, side: 0, type: o.combi ? 'combi' : 'auto' };
}
function bus(c: string, band: string): Kind {
  const L = 9.4, F = L / 2, p = [box(2.4, 2.3, L, 0, 1.55, 0, c), box(2.2, 0.16, L - 0.4, 0, 2.78, 0, '#f4f4f0'), box(2.43, 0.4, L - 0.1, 0, 0.95, 0, band), box(2.3, 0.3, L + 0.12, 0, 0.42, 0, '#24272b')], G = '#22303a';
  for (let i = 0; i < 6; i++) p.push(box(2.44, 0.85, 1.15, 0, 1.95, -F + 1.0 + i * 1.32, G)); p.push(box(0.03, 1.9, 0.95, -1.205, 1.4, F - 0.75, G), box(2.1, 1.15, 0.05, 0, 1.85, F + 0.01, G), box(1.8, 0.8, 0.05, 0, 1.95, -F - 0.01, G), box(1.7, 0.3, 0.06, 0, 2.52, F + 0.03, '#17101f'), box(1.5, 0.08, 0.03, 0, 2.52, F + 0.07, '#ffb020'), box(1.4, 0.14, 1.6, 0, 2.9, -1, '#d9dde0'));
  for (const k of [1, -1]) p.push(box(0.12, 0.4, 0.1, k * 1.32, 1.9, F + 0.12, '#17191c')); p.push(...wheels(0.46, [[1.08, F - 2], [-1.08, F - 2], [1.08, -F + 2.1], [-1.08, -F + 2.1]]));
  const l: THREE.BufferGeometry[] = []; for (const k of [1, -1]) l.push(box(0.36, 0.2, 0.06, k * 0.88, 0.72, F + 0.05, '#fff6da'), box(0.24, 0.4, 0.06, k * 0.98, 1.0, -F - 0.03, '#d8202a')); return { solid: join(p), lights: join(l), L, W: 2.4, H: 2.9, cruise: 8, side: 0, type: 'bus' };
}
function mototaxi(c: string, roof: string): Kind {
  const p = [box(1.25, 0.55, 1.25, 0, 0.62, -0.6, c), box(1.3, 0.1, 1.9, 0, 1.78, -0.45, roof), box(1.2, 0.7, 0.05, 0, 1.3, -1.2, '#e9f2f5'), box(1.05, 0.3, 0.4, 0, 0.98, -0.85, '#3a2030'), box(0.42, 0.5, 0.95, 0, 0.6, 0.45, c), box(1.0, 0.72, 0.04, 0, 1.35, 0.6, '#cfe3ec', -0.25), box(0.7, 0.05, 0.05, 0, 1.0, 0.72, '#22252a'), box(1.27, 0.12, 1.27, 0, 0.78, -0.6, '#ffffff')];
  for (const k of [1, -1]) p.push(box(0.05, 1.1, 0.05, k * 0.6, 1.25, 0.42, '#d9dde0'), box(0.05, 1.1, 0.05, k * 0.6, 1.25, -1.2, '#d9dde0'));
  // Chofer
  p.push(ball(0.2, 0.32, 0.17, 0, 1.12, 0.02, '#3a6ea8'), ball(0.14, 0.17, 0.15, 0, 1.55, 0.04, '#b57b50'), ball(0.15, 0.09, 0.16, 0, 1.66, 0.02, '#17101f'), limb([0.2, 1.25, 0.05], [0.28, 1.02, 0.62], 0.05, '#b57b50'), limb([-0.2, 1.25, 0.05], [-0.28, 1.02, 0.62], 0.05, '#b57b50'));
  p.push(...wheels(0.27, [[0.58, -0.75], [-0.58, -0.75], [0, 1.0]]), box(0.16, 0.08, 0.5, 0, 0.58, 1.0, c));
  const l = [ball(0.1, 0.1, 0.06, 0, 0.92, 0.98, '#fff6da')]; for (const k of [1, -1]) l.push(box(0.14, 0.12, 0.04, k * 0.5, 0.6, -1.24, '#d8202a')); return { solid: join(p), lights: join(l), L: 2.6, W: 1.35, H: 1.85, cruise: 7.5, side: 0.9, type: 'mototaxi' };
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
