// Estilo Wall Street: tu propia firma de corredores, lujos, fama y tratos turbios.
// Todo lo ilegal es opcional: gana mucho pero sube la "sospecha" y puede salir caro.

import type { GameState, T } from './types';
import { addXp } from './progress';
import { STOCKS } from './data';

export type Result = { ok: true } | { ok: false; reason: T };
const ok: Result = { ok: true };
const no = (es: string, en: string): Result => ({ ok: false, reason: { es, en } });

// ---------- Lujos ----------

export interface LuxuryDef { id: string; icon: string; name: T; desc: T; price: number; fame: number; upkeep: number; minLevel: number }

export const LUXURY: LuxuryDef[] = [
  { id: 'watch', icon: '⌚', name: { es: 'Reloj de oro', en: 'Gold watch' }, desc: { es: 'Todos lo notan en la oficina.', en: 'Everyone at the office notices.' }, price: 1500, fame: 5, upkeep: 0, minLevel: 3 },
  { id: 'moto', icon: '🏍️', name: { es: 'Moto deportiva', en: 'Sport bike' }, desc: { es: 'Llegas a todos lados en minutos.', en: 'You get anywhere in minutes.' }, price: 9000, fame: 10, upkeep: 40, minLevel: 6 },
  { id: 'art', icon: '🖼️', name: { es: 'Cuadro famoso', en: 'Famous painting' }, desc: { es: 'Nadie lo entiende, pero cuesta una fortuna.', en: 'Nobody gets it, but it costs a fortune.' }, price: 25000, fame: 15, upkeep: 0, minLevel: 8 },
  { id: 'car', icon: '🏎️', name: { es: 'Auto deportivo rojo', en: 'Red sports car' }, desc: { es: 'Ruge más fuerte que la bolsa en un día bueno.', en: 'Roars louder than the market on a good day.' }, price: 45000, fame: 25, upkeep: 150, minLevel: 10 },
  { id: 'yacht', icon: '🛥️', name: { es: 'Yate', en: 'Yacht' }, desc: { es: 'Fiestas en altamar con gente importante.', en: 'Parties at sea with important people.' }, price: 350000, fame: 60, upkeep: 1500, minLevel: 15 },
  { id: 'jet', icon: '✈️', name: { es: 'Jet privado', en: 'Private jet' }, desc: { es: 'Desayuno en Nueva York, cena en París.', en: 'Breakfast in New York, dinner in Paris.' }, price: 2_000_000, fame: 120, upkeep: 8000, minLevel: 20 },
];
export const LUX_BY_ID: Record<string, LuxuryDef> = Object.fromEntries(LUXURY.map((l) => [l.id, l]));

export function luxuryUpkeep(s: GameState): number {
  return s.luxury.reduce((t, id) => t + (LUX_BY_ID[id]?.upkeep ?? 0), 0);
}

export function buyLuxury(s: GameState, id: string): Result {
  const l = LUX_BY_ID[id];
  if (!l) return no('No existe.', 'Not found.');
  if (s.luxury.includes(id)) return no('Ya lo tienes.', 'You already own it.');
  if (s.level < l.minLevel) return no(`Necesitas nivel ${l.minLevel}.`, `You need level ${l.minLevel}.`);
  if (s.cash < l.price) return no('No te alcanza el efectivo.', 'Not enough cash.');
  s.cash -= l.price;
  s.luxury.push(id);
  s.fame += l.fame;
  addXp(s, 40 + l.fame);
  return ok;
}

export const PARTY_COST = 1200;
/** Fiesta en casa: cara, pero da fama, contactos y ánimo. Una por semana. */
export function throwParty(s: GameState): Result {
  const wk = Math.floor(s.day / 7);
  if (s.partyWeek === wk) return no('Ya hiciste una fiesta esta semana.', 'You already threw a party this week.');
  const cost = Math.round(PARTY_COST * (1 + s.luxury.length * 0.25));
  if (s.cash < cost) return no(`La fiesta cuesta $${cost}.`, `The party costs $${cost}.`);
  if (s.needs.energy < 30) return no('Estás muy cansado para una fiesta.', 'You are too tired for a party.');
  s.cash -= cost;
  s.partyWeek = wk;
  s.fame += 6 + s.luxury.length * 2;
  s.contacts += 4;
  s.needs.fun = Math.min(100, s.needs.fun + 45);
  s.needs.energy = Math.max(0, s.needs.energy - 30);
  addXp(s, 35);
  return ok;
}
export function partyCost(s: GameState) { return Math.round(PARTY_COST * (1 + s.luxury.length * 0.25)); }

// ---------- Tu firma ----------

export const OFFICES: { name: T; price: number; max: number; rent: number }[] = [
  { name: { es: 'Garaje de tu casa', en: 'Your garage' }, price: 0, max: 2, rent: 0 },
  { name: { es: 'Oficina pequeña', en: 'Small office' }, price: 8000, max: 6, rent: 200 },
  { name: { es: 'Piso en el centro', en: 'Downtown floor' }, price: 60000, max: 15, rent: 1500 },
  { name: { es: 'Torre de cristal', en: 'Glass tower' }, price: 400000, max: 40, rent: 8000 },
];
export const FIRM_COST = 15000;
export const BROKER_SALARY = 250;

export function canFoundFirm(s: GameState): Result {
  if (s.firm) return no('Ya tienes una firma.', 'You already have a firm.');
  if (s.jobId !== 'broker' && !s.courses.includes('license')) return no('Primero trabaja como corredor de bolsa (o saca la licencia).', 'First work as a stockbroker (or get the license).');
  if (s.cash < FIRM_COST) return no(`Necesitas $${FIRM_COST} en efectivo.`, `You need $${FIRM_COST} in cash.`);
  return ok;
}

export function foundFirm(s: GameState): Result {
  const r = canFoundFirm(s);
  if (!r.ok) return r;
  s.cash -= FIRM_COST;
  s.firm = { brokers: 1, office: 0, morale: 1, speechWeek: -1, dirtyWeek: -1, lastProfit: 0, totalProfit: 0, founded: Math.floor(s.day) };
  s.fame += 10;
  addXp(s, 150);
  return ok;
}

export function hireCost(s: GameState): number {
  return Math.round(300 * (1 + (s.firm?.brokers ?? 0) * 0.15));
}

export function hireBroker(s: GameState): Result {
  const f = s.firm;
  if (!f) return no('No tienes firma.', 'You have no firm.');
  if (f.brokers >= OFFICES[f.office].max) return no('Tu oficina está llena. Múdala a una más grande.', 'Your office is full. Move to a bigger one.');
  const c = hireCost(s);
  if (s.cash < c) return no(`Contratar cuesta $${c}.`, `Hiring costs $${c}.`);
  s.cash -= c;
  f.brokers++;
  addXp(s, 15);
  return ok;
}

export function upgradeOffice(s: GameState): Result {
  const f = s.firm;
  if (!f) return no('No tienes firma.', 'You have no firm.');
  const next = OFFICES[f.office + 1];
  if (!next) return no('Ya tienes la mejor oficina.', 'You already have the best office.');
  if (s.cash < next.price) return no(`Cuesta $${next.price}.`, `It costs $${next.price}.`);
  s.cash -= next.price;
  f.office++;
  s.fame += 10 * f.office;
  addXp(s, 100 * f.office);
  return ok;
}

/** Ganancia esperada por semana (sin la suerte). */
export function firmWeekly(s: GameState, luck = 1): { revenue: number; salaries: number; rent: number; profit: number } {
  const f = s.firm;
  if (!f) return { revenue: 0, salaries: 0, rent: 0, profit: 0 };
  const market = s.regime.kind === 'boom' ? 1.5 : s.regime.kind === 'panic' ? 0.4 : 1;
  const revenue = Math.round(f.brokers * 480 * market * f.morale * (1 + Math.min(1, s.fame / 200)) * luck);
  const salaries = f.brokers * BROKER_SALARY;
  const rent = OFFICES[f.office].rent;
  return { revenue, salaries, rent, profit: revenue - salaries - rent };
}

/** Se cobra cada viernes con el cierre de la semana. */
export function payFirm(s: GameState, rnd: () => number): number {
  const f = s.firm;
  if (!f) return 0;
  const w = firmWeekly(s, 0.75 + rnd() * 0.5);
  s.cash += w.profit;
  f.lastProfit = w.profit;
  f.totalProfit += w.profit;
  f.morale = 1 + (f.morale - 1) * 0.3;
  if (w.profit > 0) addXp(s, Math.min(120, 10 + w.profit / 50));
  return w.profit;
}

/** Discurso a tus corredores: el minijuego decide el ánimo de la semana. */
export function giveSpeech(s: GameState, mult: number): Result {
  const f = s.firm;
  if (!f) return no('No tienes firma.', 'You have no firm.');
  const wk = Math.floor(s.day / 7);
  if (f.speechWeek === wk) return no('Ya diste un discurso esta semana.', 'You already gave a speech this week.');
  f.speechWeek = wk;
  f.morale = Math.max(0.8, Math.min(1.4, mult - 0.1));
  s.fame += mult >= 1.2 ? 3 : 1;
  addXp(s, 25);
  return ok;
}
export function canSpeech(s: GameState): boolean {
  return !!s.firm && s.firm.speechWeek !== Math.floor(s.day / 7);
}

// ---------- Tratos turbios y sospecha ----------

/** Recomendar a tus clientes una acción basura para inflarla y vender caro. */
export function pumpAndDump(s: GameState, rnd: () => number): Result & { gain?: number } {
  const f = s.firm;
  if (!f) return no('Necesitas tu propia firma.', 'You need your own firm.');
  const wk = Math.floor(s.day / 7);
  if (f.dirtyWeek === wk) return no('Ya lo hiciste esta semana. Sería demasiado obvio.', 'You already did it this week. Too obvious.');
  f.dirtyWeek = wk;
  const gain = Math.round(f.brokers * (500 + rnd() * 700));
  s.cash += gain;
  s.suspicion = Math.min(120, s.suspicion + 28);
  s.dirty += gain;
  return { ok: true, gain };
}

/** Comprar con un dato secreto (información privilegiada). */
export function insiderBuy(s: GameState, rnd: () => number): { id: string; gain: number } | null {
  const pool = STOCKS.filter((d) => s.unlocked.length && !d.id.startsWith('_'));
  const d = pool[Math.floor(rnd() * pool.length)];
  if (!d) return null;
  const st = s.stocks[d.id];
  const spend = Math.max(0, Math.floor(s.cash * 0.5));
  const qty = Math.floor(spend / st.price);
  if (qty <= 0) return null;
  const jump = 1.15 + rnd() * 0.15;
  const gain = Math.round(qty * st.price * (jump - 1));
  st.price *= jump;
  s.cash += gain;
  s.dirty += gain;
  s.suspicion = Math.min(120, s.suspicion + 35);
  return { id: d.id, gain };
}

/** Cada día: la sospecha baja sola; si está alta te pueden investigar. Devuelve qué pasó. */
export function dailySuspicion(s: GameState, rnd: () => number): 'none' | 'warning' | 'caught' {
  if (s.suspicion <= 0) return 'none';
  if (s.suspicion >= 100) return 'caught';
  s.suspicion = Math.max(0, s.suspicion - 1.5);
  if (s.suspicion >= 60 && rnd() < 0.08) return rnd() < 0.35 ? 'caught' : 'warning';
  return 'none';
}

/** Te atraparon: multa grande, pierdes fama y corredores. */
export function getCaught(s: GameState): number {
  const fine = Math.round(Math.max(500, (s.cash + s.savings) * 0.3 + s.dirty * 0.5));
  let left = fine;
  const fromCash = Math.min(Math.max(0, s.cash), left);
  s.cash -= fromCash;
  left -= fromCash;
  const fromSav = Math.min(s.savings, left);
  s.savings -= fromSav;
  left -= fromSav;
  if (left > 0) s.debt += left;
  s.fame = Math.floor(s.fame * 0.6);
  if (s.firm) s.firm.brokers = Math.max(1, Math.floor(s.firm.brokers / 2));
  s.suspicion = 20;
  s.dirty = 0;
  s.stats.caught++;
  return fine;
}
