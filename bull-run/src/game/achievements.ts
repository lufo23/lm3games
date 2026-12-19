// Logros: se guardan aparte de la partida, así no se pierden al empezar de cero.

import { JOB_BY_ID } from './data';
import type { GameState, T } from './types';

export interface Achievement {
  id: string;
  name: T;
  desc: T;
  check: (s: GameState, worth: number) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_shift', name: { es: 'Primer día', en: 'First day' }, desc: { es: 'Trabaja tu primer turno', en: 'Work your first shift' }, check: (s) => s.shifts >= 1 },
  { id: 'star', name: { es: 'Trabajador estrella', en: 'Star worker' }, desc: { es: 'Saca 150% en un minijuego', en: 'Score 150% in a minigame' }, check: (s) => s.stats.bestMult >= 1.5 },
  { id: 'student', name: { es: 'Estudiante', en: 'Student' }, desc: { es: 'Termina tu primer curso', en: 'Finish your first course' }, check: (s) => s.courses.length >= 1 },
  { id: 'investor', name: { es: 'Primera inversión', en: 'First investment' }, desc: { es: 'Compra tu primera acción', en: 'Buy your first stock' }, check: (s) => Object.keys(s.holdings).length > 0 },
  { id: 'saver', name: { es: 'Ahorrador', en: 'Saver' }, desc: { es: 'Ten $500 en el banco', en: 'Have $500 in the bank' }, check: (s) => s.savings >= 500 },
  { id: 'bike', name: { es: 'Sobre ruedas', en: 'On wheels' }, desc: { es: 'Cómprate una bici', en: 'Buy a bike' }, check: (s) => s.owned.includes('bike') },
  { id: 'promo', name: { es: 'Ascenso', en: 'Promotion' }, desc: { es: 'Consigue un trabajo de $250 o más', en: 'Get a $250+ job' }, check: (s) => (JOB_BY_ID[s.jobId]?.pay ?? 0) >= 250 },
  { id: 'social', name: { es: 'Popular', en: 'Popular' }, desc: { es: 'Llega a 10 contactos', en: 'Reach 10 contacts' }, check: (s) => s.contacts >= 10 },
  { id: 'weekend', name: { es: 'Fin de semana', en: 'Weekend' }, desc: { es: 'Sal con tus amigos', en: 'Go out with friends' }, check: (s) => s.stats.outings >= 1 },
  { id: 'gigs', name: { es: 'Cachuelero', en: 'Hustler' }, desc: { es: 'Haz 5 cachuelos', en: 'Do 5 side gigs' }, check: (s) => s.stats.gigs >= 5 },
  { id: 'missions', name: { es: 'Cumplidor', en: 'Reliable' }, desc: { es: 'Cumple 10 misiones del día', en: 'Complete 10 daily missions' }, check: (s) => s.stats.missions >= 10 },
  { id: 'home', name: { es: 'Casa renovada', en: 'Home makeover' }, desc: { es: 'Mejora todos tus muebles', en: 'Upgrade all your furniture' }, check: (s) => Object.values(s.furniture).every((l) => l >= 1) },
  { id: 'survivor', name: { es: 'Sobreviviente', en: 'Survivor' }, desc: { es: 'Vive 4 semanas', en: 'Live 4 weeks' }, check: (s) => s.day >= 28 },
  { id: 'debtfree', name: { es: 'Sin deudas', en: 'Debt free' }, desc: { es: 'Llega a la semana 4 sin deber nada', en: 'Reach week 4 owing nothing' }, check: (s) => s.day >= 28 && s.debt === 0 },
  { id: 'k1', name: { es: 'Mil dólares', en: 'A thousand' }, desc: { es: 'Patrimonio de $1.000', en: '$1,000 net worth' }, check: (_s, w) => w >= 1_000 },
  { id: 'k10', name: { es: 'Diez mil', en: 'Ten thousand' }, desc: { es: 'Patrimonio de $10.000', en: '$10,000 net worth' }, check: (_s, w) => w >= 10_000 },
  { id: 'k100', name: { es: 'Cien mil', en: 'A hundred grand' }, desc: { es: 'Patrimonio de $100.000', en: '$100,000 net worth' }, check: (_s, w) => w >= 100_000 },
  { id: 'senior', name: { es: 'Senior', en: 'Senior' }, desc: { es: 'Asciende a Senior en un trabajo', en: 'Get promoted to Senior' }, check: (s) => (s.jobRank ?? 0) >= 2 },
  { id: 'cat', name: { es: 'Amigo peludo', en: 'Furry friend' }, desc: { es: 'Adopta un gato', en: 'Adopt a cat' }, check: (s) => s.owned.includes('cat') },
  { id: 'firm', name: { es: 'Jefe de jefes', en: 'Boss of bosses' }, desc: { es: 'Funda tu propia firma', en: 'Found your own firm' }, check: (s) => !!s.firm },
  { id: 'lux', name: { es: 'Gustos caros', en: 'Expensive taste' }, desc: { es: 'Compra tu primer lujo', en: 'Buy your first luxury' }, check: (s) => s.luxury.length >= 1 },
  { id: 'million', name: { es: '¡Millonario!', en: 'Millionaire!' }, desc: { es: 'Patrimonio de $1.000.000', en: '$1,000,000 net worth' }, check: (_s, w) => w >= 1_000_000 },
];

export interface Meta {
  achievements: string[];
  bestWorth: number;
  bestDays: number;
  runs: number;
  /** Racha de días seguidos jugando (fecha local AAAA-MM-DD del último día). */
  streak: number;
  /** Mejor resultado de cada minijuego (0,6 a 1,8). */
  miniBest?: Record<string, number>;
  lastDay: string;
}

export function emptyMeta(): Meta {
  return { achievements: [], bestWorth: 0, bestDays: 0, runs: 1, streak: 0, lastDay: '' };
}

/** Revisa logros nuevos y récords. Devuelve los logros recién conseguidos. */
export function updateMeta(meta: Meta, s: GameState, worth: number): Achievement[] {
  meta.bestWorth = Math.max(meta.bestWorth, worth);
  meta.bestDays = Math.max(meta.bestDays, Math.floor(s.day));
  const fresh = ACHIEVEMENTS.filter((a) => !meta.achievements.includes(a.id) && a.check(s, worth));
  for (const a of fresh) meta.achievements.push(a.id);
  return fresh;
}
