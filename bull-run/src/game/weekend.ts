// Fin de semana: salidas (cuestan dinero pero suben otras cosas) y cachuelos
// (trabajos cortos que pagan al toque). Y las misiones del día.

import { FIRST_WEEKDAY } from './data';
import type { GameState, T } from './types';

export interface Outing {
  id: string;
  name: T;
  /** Lo que cuesta (salidas) o 0. */
  cost: number;
  /** Lo que pagan al terminar (cachuelos). */
  pay?: number;
  hours: number;
  fun?: number;
  energy?: number;
  contacts?: number;
  wellbeing?: number;
  gig?: boolean;
  /** Solo llega como oferta por el celular. */
  hidden?: boolean;
  /** Salida de noche (18:00 a 23:00); las demás son de día (8:00 a 18:00). */
  night?: boolean;
}

export const OUTINGS: Outing[] = [
  { id: 'park', name: { es: 'Correr en el parque', en: 'Run in the park' }, cost: 0, hours: 2, fun: 10, energy: -10, wellbeing: 6 },
  { id: 'football', name: { es: 'Fútbol con amigos', en: 'Football with friends' }, cost: 5, hours: 3, fun: 22, energy: -15, contacts: 1 },
  { id: 'cinema', name: { es: 'Cine con amigos', en: 'Movies with friends' }, cost: 12, hours: 3, fun: 35, contacts: 1 },
  { id: 'fair', name: { es: 'Feria de emprendedores', en: 'Entrepreneurs fair' }, cost: 8, hours: 3, fun: 8, contacts: 3 },
  { id: 'museum', name: { es: 'Museo', en: 'Museum' }, cost: 6, hours: 2, fun: 15, wellbeing: 3 },
  { id: 'beach', name: { es: 'Día de playa', en: 'Beach day' }, cost: 15, hours: 5, fun: 40, energy: -15, wellbeing: 5 },
  { id: 'karaoke', name: { es: '🌙 Karaoke', en: '🌙 Karaoke' }, cost: 20, hours: 3, fun: 35, energy: -10, contacts: 2, night: true },
  { id: 'party', name: { es: '🌙 Discoteca', en: '🌙 Night club' }, cost: 30, hours: 5, fun: 45, energy: -30, contacts: 3, wellbeing: -4, night: true },
  { id: 'gig_flyers', name: { es: 'Cachuelo: repartir volantes', en: 'Side gig: hand out flyers' }, cost: 0, pay: 20, hours: 3, energy: -15, gig: true },
  { id: 'gig_extra', name: { es: 'Turno extra', en: 'Extra shift' }, cost: 0, pay: 40, hours: 4, energy: -20, gig: true, hidden: true },
  { id: 'gig_moving', name: { es: 'Cachuelo: ayudar en una mudanza', en: 'Side gig: help a move' }, cost: 0, pay: 35, hours: 5, energy: -35, fun: -10, gig: true },
];
export const OUTING_BY_ID = Object.fromEntries(OUTINGS.map((o) => [o.id, o])) as Record<string, Outing>;

/** Salidas y cachuelos por día. */
export const OUTINGS_PER_DAY = 2;

export interface Mission {
  id: string;
  text: T;
  reward: number;
  contacts?: number;
  weekend?: boolean;
  /** Se revisa al terminar el día (y no antes). */
  atNight?: boolean;
  when?: (s: GameState) => boolean;
  check: (s: GameState) => boolean;
}

export const MISSIONS: Mission[] = [
  { id: 'mini120', text: { es: 'Saca 120% o más en el minijuego del trabajo', en: 'Score 120% or more in the work minigame' }, reward: 15, check: (s) => s.today.bestMult >= 1.2 },
  { id: 'eat3', text: { es: 'Come 3 veces hoy', en: 'Eat 3 times today' }, reward: 8, check: (s) => s.today.meals >= 3 },
  { id: 'save20', text: { es: 'Deposita $20 en el banco', en: 'Deposit $20 in the bank' }, reward: 6, when: (s) => s.cash >= 20, check: (s) => s.today.deposit >= 20 },
  { id: 'study2', text: { es: 'Estudia 2 horas', en: 'Study for 2 hours' }, reward: 10, when: (s) => !!s.studying, check: (s) => s.today.study >= 2 },
  { id: 'buy1', text: { es: 'Compra una inversión', en: 'Buy an investment' }, reward: 10, when: (s) => s.courses.includes('finance'), check: (s) => s.today.buys >= 1 },
  { id: 'nocoffee', text: { es: 'No tomes café hoy', en: "Don't drink coffee today" }, reward: 6, atNight: true, check: (s) => s.coffeeToday === 0 },
  { id: 'mood', text: { es: 'Termina el día con ánimo sobre 60', en: 'End the day with mood above 60' }, reward: 8, atNight: true, check: (s) => s.needs.fun > 60 },
  { id: 'out1', text: { es: 'Sal con tus amigos', en: 'Go out with your friends' }, reward: 5, contacts: 1, weekend: true, check: (s) => s.today.outings >= 1 },
  { id: 'gig1', text: { es: 'Haz un cachuelo', en: 'Do a side gig' }, reward: 10, weekend: true, check: (s) => s.today.gigs >= 1 },
  { id: 'park', text: { es: 'Sal a correr al parque', en: 'Go for a run in the park' }, reward: 5, weekend: true, check: (s) => s.today.park >= 1 },
];
export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m])) as Record<string, Mission>;

export function isWeekend(day: number): boolean {
  return (FIRST_WEEKDAY + day) % 7 >= 5;
}

export function freshToday(): GameState['today'] {
  return { meals: 0, deposit: 0, study: 0, buys: 0, bestMult: 0, outings: 0, gigs: 0, park: 0 };
}
