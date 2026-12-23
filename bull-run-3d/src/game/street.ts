// Cosas para hacer en la calle: repartos con tiempo y una carrera por el malecón.
import { ROADS } from '../world/city';

export interface Spot { x: number; z: number; name: string }
export const PICKUPS: Spot[] = [{ x: 62.6, z: -35.4, name: 'Arcos Burger' }, { x: -35.4, z: 66, name: 'Cevichería El Puerto' }];
const DROPS: Spot[] = [
  { x: -78.5, z: -35.2, name: 'la casa celeste' }, { x: 8.5, z: -35.2, name: 'la casa mostaza' }, { x: -35.2, z: 13, name: 'la casa verde' }, { x: -92.8, z: -6, name: 'la casa frente al mar' },
  { x: -58, z: -92.8, name: 'la casa lila' }, { x: 13, z: -92.8, name: 'la casa celeste del norte' }, { x: 35.2, z: -10, name: 'la torre azul' }, { x: 92.8, z: 40, name: 'la torre del este' }, { x: -28.8, z: 76, name: 'la torre lila' },
];
export const RACE_START: Spot = { x: -99, z: -62, name: 'Vuelta al malecón' };
const [a, b, c, d] = ROADS;
export const RACE: [number, number][] = [[a, b], [a, c], [a, d], [b, d], [b, c], [c, c], [c, b], [b, b], [b, a], [a, a], [-99, -66]];
export const MEDALS = [{ t: 46, name: 'Oro', prize: 80 }, { t: 55, name: 'Plata', prize: 45 }, { t: 70, name: 'Bronce', prize: 20 }] as const;
export const DELIVERIES = 3;

export type Gig = { kind: 'reparto'; to: Spot; t: number; limit: number; pay: number; hits: number } | { kind: 'carrera'; i: number; t: number };

export function newDelivery(from: Spot, bonus: number, r = Math.random): Gig {
  const far = DROPS.filter((q) => Math.abs(q.x - from.x) + Math.abs(q.z - from.z) > 60), to = far[Math.floor(r() * far.length)], dist = Math.abs(to.x - from.x) + Math.abs(to.z - from.z);
  return { kind: 'reparto', to, t: 0, limit: Math.round(dist / 8 + 14), pay: Math.round((12 + dist * 0.11) * bonus), hits: 0 };
}
