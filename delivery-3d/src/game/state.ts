export interface Save { v: 1; cash: number; day: number; stars: number; moto: number; bag: number; won: boolean; best: number; orders: number; reds: number; bites: number; bribes: number; /** Mejor combo, en soles. */ combo: number; /** Piruetas ya descubiertas. */ moves: string[]; tips: string[]; music: number; sfx: number; quality: 'auto' | 'baja' | 'alta'; assist: boolean }
const KEY = 'altoque.v1';
export const fresh = (): Save => ({ v: 1, cash: 12, day: 1, stars: 4.2, moto: 0, bag: 0, won: false, best: 0, orders: 0, reds: 0, bites: 0, bribes: 0, combo: 0, moves: [], tips: [], music: 45, sfx: 75, quality: 'auto', assist: true });
export function load(): Save | null { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s?.v === 1 ? { ...fresh(), ...s } : null; } catch { return null; } }
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* navegación privada: se juega sin guardar */ } }
