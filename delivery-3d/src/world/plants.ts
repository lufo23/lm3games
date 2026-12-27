// Copas y matas: una bola oscura por dentro y racimos de hojas por fuera.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const U = 0.012; // esquina blanca de la textura de hojas: color plano para troncos y relleno

/** Copa de radio r centrada en el origen, con n racimos. */
export function leafBall(r: number, lo: string, hi: string, n: number, seed = 1): THREE.BufferGeometry {
  const rand = () => { seed = (seed * 16807 + 11) % 2147483647; return Math.abs(seed) / 2147483647; }, a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color();
  const core = new THREE.IcosahedronGeometry(r * 0.74, 1), cp = core.attributes.position, cu = core.attributes.uv, col = new Float32Array(cp.count * 3);
  for (let i = 0; i < cp.count; i++) { cu.setXY(i, U, U); const y = cp.getY(i); core.attributes.normal.setXYZ(i, cp.getX(i) / r, y / r, cp.getZ(i) / r); c.copy(a).lerp(b, Math.max(0, y / r) * 0.45).multiplyScalar(0.85).toArray(col, i * 3); }
  core.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const P: number[] = [], N: number[] = [], T: number[] = [], C: number[] = [], d = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3(), at = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 1.8, g = i * 2.39996 + rand() * 0.6, k = Math.sqrt(Math.max(0, 1 - y * y)); d.set(Math.cos(g) * k, y, Math.sin(g) * k);
    q.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(1.5).add(d).normalize(); t.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(q).normalize(); s.crossVectors(q, t);
    const w = r * (0.62 + rand() * 0.24), m = 0.82 + rand() * 0.34; at.copy(d).multiplyScalar(r * (0.72 + rand() * 0.2));
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      v.copy(at).addScaledVector(t, e * w).addScaledVector(s, f * w); P.push(v.x, v.y, v.z); T.push(e * 0.5 + 0.5, f * 0.5 + 0.5);
      c.copy(a).lerp(b, THREE.MathUtils.clamp(v.y / r * 0.55 + 0.52, 0, 1)).multiplyScalar(m); C.push(c.r, c.g, c.b); v.normalize().lerp(d, 0.4).normalize(); N.push(v.x, v.y, v.z);
    }
  }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); h.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const all = mergeGeometries([core, h], false)!; core.dispose(); h.dispose(); return all;
}
/** Marca una pieza para que salga de color plano con el material de hojas. */
export function plain(g: THREE.BufferGeometry) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, U, U); return g; }
