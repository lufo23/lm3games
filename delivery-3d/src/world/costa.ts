// Trazo de la Costa Verde: una pista aparte, lejos de la ciudad, para los piques. s avanza hacia el norte; lat es a la derecha (el acantilado).
export const COSTA = { x: -2000, z: 470, len: 900, runoff: 70, back: 26, half: 7, wall: 7.35 };
const bend = (s: number) => { const k = Math.max(0, Math.min(1, (s - 40) / 110)), e = k * k * (3 - 2 * k); return e * (34 * Math.sin(s / 118) + 9 * Math.sin(s / 47 + 0.8)); };
export const costaX = (s: number) => COSTA.x + bend(s);
/** Cuánto se corre la pista a la derecha por cada metro de avance. */
export const costaD = (s: number) => (bend(s + 0.5) - bend(s - 0.5));
export const enCosta = (x: number) => x < -1000;
export function costaP(s: number, lat: number): [number, number] { const d = costaD(s), L = Math.hypot(1, d); return [costaX(s) + lat / L, COSTA.z - s + (lat * d) / L]; }
/** Rumbo de la pista en ese punto. */
export const costaH = (s: number) => Math.atan2(costaD(s), -1);
export function costaS(x: number, z: number) { let s = COSTA.z - z, lat = 0; for (let i = 0; i < 3; i++) { const d = costaD(s), L = Math.hypot(1, d); lat = ((x - costaX(s)) + (COSTA.z - s - z) * -d) / L; s = COSTA.z - z + (lat * d) / L; } return { s, lat }; }
/** Muros de la pista: hacia dónde y cuánto empujar. */
export function costaWall(x: number, z: number): { nx: number; nz: number; d: number } | null {
  if (!enCosta(x)) return null; const { s, lat } = costaS(x, z), d = costaD(s), L = Math.hypot(1, d), W = COSTA.wall;
  if (s < -COSTA.back) return { nx: 0, nz: -1, d: -COSTA.back - s }; if (s > COSTA.len + COSTA.runoff) return { nx: 0, nz: 1, d: s - COSTA.len - COSTA.runoff };
  if (Math.abs(lat) <= W) return null; const k = -Math.sign(lat); return { nx: k / L, nz: (k * d) / L, d: Math.abs(lat) - W };
}
/** Rampas y derrumbes de la carrera, en (s, lat). */
export const COSTA_RAMPS: [number, number][] = [[205, 1.8], [430, -2], [640, 0.5], [790, -2.5]];
export const DERRUMBES: [number, number][] = [[150, 5.4], [330, 5.2], [520, 5.5], [700, 5.2]];
export const PUENTES = [285, 575];
