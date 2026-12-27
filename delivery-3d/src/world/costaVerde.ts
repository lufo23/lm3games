// La Costa Verde de los piques: pista entre el mar y el acantilado, con Miraflores asomado arriba.
import * as THREE from 'three';
import { Builder, rng, type Box } from './builder';
import { signTex } from './materials';
import { palm } from './house';
import { gente } from './lugares';
import { rampa } from './city';
import { COSTA, COSTA_RAMPS, costaH, costaP, DERRUMBES, PUENTES } from './costa';

const PI = Math.PI, Y = -0.12;
export function buildCosta(): { group: THREE.Group; boxes: Box[] } {
  const group = new THREE.Group(), boxes: Box[] = [], r = rng(515), S0 = -COSTA.back - 30, S1 = COSTA.len + COSTA.runoff + 130, STEP = 6, CH = 168;
  const sign = (t: string, bg: string, fg: string, w: number, h: number, s: number, lat: number, y: number, ry: number, sub?: string) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex(t, bg, fg, 512, Math.round((512 * h) / w), sub), color: '#e8e8e8' })), [x, z] = costaP(s, lat); m.position.set(x, y, z); m.rotation.y = costaH(s) + ry; group.add(m); };
  // Ruido fijo del acantilado, igual en los bordes de cada tramo
  const n = (s: number, k: number) => Math.sin(s * 0.11 + k * 2.1) * 0.5 + Math.sin(s * 0.043 + k * 1.3) * 0.7 + Math.sin(s * 0.37 + k * 4) * 0.25;
  for (let c0 = S0; c0 < S1; c0 += CH) {
    const b = new Builder(), c1 = Math.min(S1, c0 + CH), N = Math.round((c1 - c0) / STEP), inn = (s: number) => s >= c0 && s < c1;
    /** Franja que sigue la pista: cada columna da (lat, altura). */
    const strip = (cols: ((s: number) => [number, number])[], color: string, o: Parameters<Builder['add']>[5] = {}) => {
      const p: number[] = [], id: number[] = [], M = cols.length; for (let i = 0; i <= N; i++) { const s = c0 + ((c1 - c0) * i) / N; for (const f of cols) { const [lat, y] = f(s), [x, z] = costaP(s, lat); p.push(x, y, z); } if (i < N) for (let k = 0; k < M - 1; k++) { const a = i * M + k; id.push(a, a + 1, a + M, a + 1, a + M + 1, a + M); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); b.add(g, color, 0, 0, 0, o);
    };
    const at = (s: number, lat: number, fn: () => void, y = 0, ry = 0) => { const [x, z] = costaP(s, lat); b.at(x, z, costaH(s) + PI + ry, fn, y); };
    strip([() => [-7.9, Y], () => [8.2, Y]], '#5d6168', { mat: 'asphalt', tex: 9 }); for (const l of [-7, 7]) strip([() => [l - 0.09, Y + 0.02], () => [l + 0.09, Y + 0.02]], '#f4f4ef');
    strip([() => [-11.5, 0.02], () => [-7.9, 0.02]], '#d6c7a8', { mat: 'tile', tex: 2.2 }); strip([() => [8.2, 0.02], () => [10.4, 0.05]], '#8a7a5c');
    strip([(s) => [-31 - n(s, 9) * 2, -3.2], (s) => [-23 - n(s, 9) * 2, -1.9], () => [-15, -0.5], () => [-11.5, 0]], '#b3a894', { mat: 'grass', tex: 4 });
    strip([(s) => [-26.6 - n(s, 9) * 2, -2.05], (s) => [-24.6 - n(s, 9) * 2, -2.0]], '#ffffff');
    // Acantilado por capas, con césped arriba
    const face: ((s: number) => [number, number])[] = [() => [10.4, 0], (s) => [11.6 + n(s, 1) * 0.6, 4 + n(s, 2)], (s) => [13.4 + n(s, 3) * 0.9, 9 + n(s, 4)], (s) => [14.6 + n(s, 5) * 0.8, 14.5 + n(s, 6)], (s) => [17 + n(s, 7), 20 + n(s, 8) * 0.5]];
    strip(face.slice(0, 2), '#9b8a72'); strip(face.slice(1, 3), '#b3a185'); strip(face.slice(2, 4), '#a08f77'); strip(face.slice(3, 5), '#bdae94'); strip([face[4], () => [21, 20.6], () => [36, 20.6]], '#6fb04c', { mat: 'grass', tex: 6 }); strip([() => [36, 20.62], () => [44, 20.62]], '#5d6168', { mat: 'asphalt', tex: 9 }); strip([() => [44, 20.6], () => [95, 20.6]], '#cfc8ba', { mat: 'tile', tex: 3 });
    for (let s = Math.ceil(c0 / 6) * 6; s < c1; s += 6) {
      for (const lat of [-2.4, 2.4]) at(s, lat, () => b.floor(0.15, 2.6, 0, Y + 0.02, 0, '#ffffff'));
      // Muro bajo del lado del mar y guardavía del lado del cerro
      at(s, -7.85, () => { b.box(0.34, 0.72, 5.9, 0, Y, 0, (s / 6) % 2 ? '#f4f1ea' : '#d8302a', { r: 0.04 }); }); at(s, 7.8, () => { b.box(0.1, 0.32, 6.1, 0, 0.45, 0, '#c9ced2'); b.box(0.14, 0.7, 0.14, 0, 0, 0, '#8b9299'); });
      // Matas y malla sobre el acantilado
      if (r() < 0.75) { const k = r(), l = face[1 + Math.floor(k * 3)](s); at(s, l[0] - 0.1, () => b.ball(0.9 + r() * 1.1, 0, l[1], 0, ['#5f8f3f', '#7aa84a', '#4c7a3a', '#c4518a'][Math.floor(r() * 4)], { seg: 7, s: [0.6, 0.8, 1.6] })); }
      if (s % 36 === 0) { at(s, -8.8, () => { b.cyl(0.07, 0.11, 7, 0, 0, 0, '#e2e5ea', { seg: 7 }); b.box(2.6, 0.09, 0.09, 1.2, 6.9, 0, '#e2e5ea'); b.box(0.9, 0.12, 0.3, 2.3, 6.78, 0, '#fff1c9', { mat: 'glow' }); }); }
      if (s % 30 === 0) { at(s + 9, 24, () => palm(b, 5.5 + r() * 2), 20.6); const h = 20 + r() * 34, w = 13 + r() * 6; at(s, 54 + r() * 5, () => { b.tower(w, h, 13, 0, 0, 0, ['#f4e6cf', '#cfe0ea', '#e6dcff', '#ffe2c4', '#d9f0ea', '#f3d2dc'][Math.floor(r() * 6)], 3.1); b.box(w + 0.6, 0.6, 13.6, 0, h, 0, '#ffffff'); }, 20.6); }
      if (s % 18 === 0) { const c = ['#ff6b5e', '#ffcf4a', '#3fb0d8', '#7ae04b'][Math.floor(r() * 4)]; at(s, -15.5 - r() * 3, () => { b.cyl(0.04, 0.04, 2.3, 0, 0, 0, '#ffffff', { seg: 5 }); b.cyl(0.05, 1.5, 0.55, 0, 2, 0, c, { seg: 9 }); b.box(0.8, 0.06, 1.8, 1.3, 0.25, 0.3, '#ffffff'); }, -0.75); }
    }
    // Derrumbes: piedras en el carril pegado al cerro
    for (const [s, lat] of DERRUMBES) if (inn(s)) { for (let i = 0; i < 9; i++) at(s + (r() - 0.5) * 3, lat + (r() - 0.35) * 2.2, () => b.ball(0.3 + r() * 0.45, 0, Y + 0.15, 0, ['#a98a62', '#8f7450', '#c0a27a'][i % 3], { seg: 5 })); at(s, lat, () => b.block(2.4, 1.2, 2.4, 0, Y, 0, false)); for (const k of [-9, -7]) at(s + k, lat - 0.8 - (k + 9) * 0.4, () => { b.cyl(0.03, 0.2, 0.62, 0, Y, 0, '#ff7a2b', { seg: 8 }); b.cyl(0.1, 0.135, 0.14, 0, Y + 0.28, 0, '#ffffff', { seg: 8 }); }); }
    for (const [s, lat] of COSTA_RAMPS) if (inn(s)) { const [x, z] = costaP(s, lat); rampa(b, x, z, costaH(s)); }
    // Puentes peatonales con gente mirando
    for (const s of PUENTES) if (inn(s)) at(s, 0, () => { b.box(25, 0.5, 2.6, 1, 6, 0, '#d9d4c8'); for (const k of [-1.2, 1.2]) { b.box(25, 0.08, 0.08, 1, 7.5, k, '#2f8f74'); for (let i = 0; i < 13; i++) b.box(0.06, 1, 0.06, -11 + i * 2, 6.5, k, '#2f8f74'); } for (const k of [-9.6, 9.6]) b.box(1, 6.1, 1.4, k, Y, 0, '#c3beb2'); for (let i = 0; i < 6; i++) b.at(0, 0, 0, () => gente(b, -6 + i * 2.3, 0.4, i % 3 ? 0 : PI, i + 3), 6.5); });
    // Salida y meta
    for (const [s, meta] of [[0, 0], [COSTA.len, 1]]) if (inn(s)) {
      at(s, 0, () => { for (let i = 0; i < 15; i++) for (let k = 0; k < 3; k++) b.floor(0.95, 0.7, -6.7 + i * 0.95, Y + 0.025, k * 0.7, (i + k) % 2 ? '#17101f' : '#ffffff'); for (const k of [-8.2, 8.2]) b.box(0.5, 6.4, 0.5, k, 0, 0, meta ? '#d6ff3f' : '#ff2e88'); b.box(17, 1.7, 0.4, 0, 5, 0, '#17101f'); for (let i = 0; i < 9; i++) b.ball(0.16, -7.6 + i * 1.9, 6.85, 0, '#fff6da', { mat: 'glow', seg: 6 }); });
      for (let i = 0; i < (meta ? 20 : 14); i++) { const side = i % 3 ? -1 : 1, q = s + (i - 7) * 1.5; at(q, side < 0 ? -9.2 - (i % 2) * 0.9 : 9, () => gente(b, 0, 0, side < 0 ? PI / 2 : -PI / 2, i * 3 + meta)); }
    }
    // Muelle con restaurante
    if (inn(400)) at(400, 0, () => { b.box(60, 0.4, 3, -45, 0.2, 0, '#b5713f'); for (let i = 0; i < 12; i++) for (const k of [-1.2, 1.2]) b.cyl(0.16, 0.16, 4, -17 - i * 5, -3.6, k, '#7d5a3c', { seg: 6 }); b.box(20, 0.5, 22, -84, 0.2, 0, '#b5713f'); b.box(15, 4.4, 16, -84, 0.7, 0, '#f7f3e6'); for (const [w, h, y] of [[17, 1.6, 5.1], [11, 1.6, 6.7], [5, 2.4, 8.3]]) b.box(w, h, w + 1, -84, y, 0, '#2f8f9a'); for (let i = 0; i < 6; i++) b.box(0.1, 2.2, 1.7, -76.4, 1.6, -6.2 + i * 2.5, '#ffdca2', { mat: 'glow' }); });
    group.add(b.build()); boxes.push(...b.colliders.filter((q) => q.y1 - q.y0 < 1.4 && q.y0 < 0));
  }
  sign('¡PIQUES!', '#17101f', '#ff2e88', 12, 1.5, -0.3, 0, 5.85, PI, 'Si preguntan, estamos repartiendo'); sign('META', '#17101f', '#d6ff3f', 12, 1.5, COSTA.len - 0.3, 0, 5.85, PI, 'El último paga las gaseosas');
  sign('COSTA VERDE', '#1f6f4a', '#ffffff', 9, 1.4, PUENTES[0] - 1.45, 0, 6.9, PI, 'De verde, algo tiene'); sign('ZONA DE DERRUMBES', '#ffd23f', '#17101f', 9, 1.4, PUENTES[1] - 1.45, 0, 6.9, PI, 'Maneje con fe'); sign('MÁXIMO 60', '#ffffff', '#d3122a', 2.6, 1.5, 70, 9.2, 3.4, PI, 'es un decir'); sign('LA ROSA MAREADA', '#2f8f9a', '#ffffff', 11, 1.2, 400, -76.2, 6, PI / 2 * -1, 'Restaurante con olas');
  return { group, boxes };
}
