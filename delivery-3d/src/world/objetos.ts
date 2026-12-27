// Objetos de calle hechos por artistas de Poly Haven (licencia CC0), aligerados y con una sola textura para todos.
import * as THREE from 'three';
import datos from '../assets/objetos.json';

export type Objeto = keyof typeof datos;
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const listos = new Map<Objeto, THREE.BufferGeometry>();

/** Una copia del objeto, en metros, centrada y apoyada en el piso. */
export function objeto(name: Objeto, s = 1): THREE.BufferGeometry {
  let g = listos.get(name);
  if (!g) {
    const d = datos[name], p = Float32Array.from(new Int16Array(bytes(d.p)), (v) => (v / 32767) * d.q), n = Float32Array.from(new Int8Array(bytes(d.n)), (v) => v / 127), u = Float32Array.from(new Uint16Array(bytes(d.u)), (v) => v / 65535);
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(new Uint16Array(bytes(d.i))), 1)); listos.set(name, g);
  }
  const c = g.clone(); if (s !== 1) c.scale(s, s, s); return c;
}
