import { START, type Facade } from './facade';
import { newMarket, type Market } from './market';
import { firstCar, type MyCar } from './cars';
import type { Look } from '../actors/character';

export interface Save {
  v: 1; cash: number; day: number; hour: number; worked: boolean; hits: number; shifts: number; earned: number;
  facade: Facade; owned: string[]; look: Look; quality: 'auto' | 'baja' | 'alta'; music: number; sfx: number; upgraded: boolean; steps: boolean; market: Market; car: MyCar; gigs: number; raced: boolean; best: number; sens: number; assist: boolean;
}
const KEY = 'bullrun3d.v1';
export const LOOKS: Record<'m' | 'f', Look> = {
  m: { body: 'm', skin: '#dba077', hair: '#2a1b14', hairStyle: 1, shirt: '#3aa676', pants: '#2f3e5c', shoes: '#f2f2f2' },
  f: { body: 'f', skin: '#dba077', hair: '#4b2e1d', hairStyle: 3, shirt: '#3aa676', pants: '#2f3e5c', shoes: '#f2f2f2' },
};
export const fresh = (look: Look = LOOKS.m): Save => ({ v: 1, cash: 0, day: 1, hour: 8, worked: false, hits: 0, shifts: 0, earned: 0, facade: { ...START }, owned: [], look: { ...look }, quality: 'auto', music: 60, sfx: 80, upgraded: false, steps: true, market: newMarket(), car: firstCar(), gigs: 0, raced: false, best: 0, sens: 50, assist: true });
export function load(): Save | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s?.v === 1 ? { ...fresh(), ...s } : null; } catch { return null; }
}
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* navegación privada: se juega sin guardar */ } }
