// Inversiones extra: velas, favoritos, alertas, salidas a bolsa, trading rápido,
// préstamo para invertir y plazo fijo. Funciones sin pantalla.

import type { GameState, T } from './types';
import { STOCK_BY_ID } from './data';
import { addXp } from './progress';

export type Result = { ok: true } | { ok: false; reason: T };
const ok: Result = { ok: true };
const no = (es: string, en: string): Result => ({ ok: false, reason: { es, en } });

export interface Candle { o: number; h: number; l: number; c: number }

/** Guarda la vela del día que termina (apertura, máximo, mínimo, cierre). */
export function closeCandle(s: GameState, id: string) {
  const st = s.stocks[id];
  const xs = st.intraday.length ? st.intraday : [st.price];
  const c: Candle = { o: xs[0], h: Math.max(...xs, st.price), l: Math.min(...xs, st.price), c: st.price };
  (st.candles ??= []).push(c);
  if (st.candles.length > 120) st.candles.shift();
}

/** Velas para el gráfico; si la partida es vieja, las arma con los cierres. */
export function candlesOf(s: GameState, id: string, days: number): Candle[] {
  const st = s.stocks[id];
  let cs = st.candles && st.candles.length >= 2 ? st.candles : st.history.map((c, i, a) => {
    const o = i ? a[i - 1] : c;
    return { o, c, h: Math.max(o, c) * 1.01, l: Math.min(o, c) * 0.99 };
  });
  const xs = st.intraday.length ? st.intraday : [st.price];
  cs = [...cs, { o: xs[0], h: Math.max(...xs, st.price), l: Math.min(...xs, st.price), c: st.price }];
  return cs.slice(-days);
}

/** Rango típico en un año: [pérdida posible, ganancia posible] en fracción. */
export function potential(id: string): [number, number] {
  const d = STOCK_BY_ID[id];
  return [d.mu - d.sigma, d.mu + d.sigma];
}

export function toggleFav(s: GameState, id: string) {
  s.favs = s.favs.includes(id) ? s.favs.filter((x) => x !== id) : [...s.favs, id];
}

export function setAlert(s: GameState, id: string, price: number): Result {
  if (!(price > 0)) return no('Precio inválido.', 'Invalid price.');
  const cur = s.stocks[id].price;
  s.alerts = s.alerts.filter((a) => a.id !== id);
  s.alerts.push({ id, price, dir: price >= cur ? 'up' : 'down' });
  return ok;
}

/** Revisa alertas; devuelve las que saltaron (y las borra). */
export function checkAlerts(s: GameState): { id: string; price: number; dir: 'up' | 'down' }[] {
  const hit = s.alerts.filter((a) => (a.dir === 'up' ? s.stocks[a.id].price >= a.price : s.stocks[a.id].price <= a.price));
  if (hit.length) s.alerts = s.alerts.filter((a) => !hit.includes(a));
  return hit;
}

// ---------- Salidas a bolsa ----------

const IPO_NAMES: [string, string, string][] = [
  ['🤖', 'RoboMascota', 'RoboPet'], ['🛸', 'Viajes a Marte', 'Mars Trips'], ['🥑', 'Palta Express', 'Avocado Express'],
  ['🎮', 'Juegos Nube', 'Cloud Games'], ['🔋', 'Batería Eterna', 'Forever Battery'], ['🍕', 'Pizza Drone', 'Drone Pizza'],
  ['🧠', 'Cerebro IA', 'Brain AI'], ['🚲', 'Bici Voladora', 'Flying Bike'], ['🌮', 'Taco Cohete', 'Rocket Taco'],
];

export function maybeOfferIpo(s: GameState, rnd: () => number) {
  if (!s.courses.includes('finance') || s.ipoOffer || s.day < 6 || rnd() > 0.05) return;
  const [icon, es, en] = IPO_NAMES[Math.floor(rnd() * IPO_NAMES.length)];
  s.ipoOffer = { icon, name: { es, en }, until: Math.floor(s.day) + 1 };
}

export function ipoBuy(s: GameState, amount: number): Result {
  const o = s.ipoOffer;
  if (!o) return no('No hay ninguna salida a bolsa ahora.', 'No IPO right now.');
  if (s.cash < amount) return no('No te alcanza el efectivo.', 'Not enough cash.');
  s.cash -= amount;
  s.ipos.push({ icon: o.icon, name: o.name, cost: amount, resolveDay: Math.floor(s.day) + 1 });
  s.ipoOffer = null;
  return ok;
}

/** Primer día de cotización: puede caer, subir o explotar. Se vende sola. */
export function resolveIpos(s: GameState, rnd: () => number): { name: T; icon: string; cost: number; back: number }[] {
  const day = Math.floor(s.day);
  const done = s.ipos.filter((x) => x.resolveDay <= day);
  if (!done.length) return [];
  s.ipos = s.ipos.filter((x) => x.resolveDay > day);
  return done.map((x) => {
    const r = rnd();
    const mult = r < 0.4 ? 0.45 + rnd() * 0.45 : r < 0.78 ? 1.1 + rnd() * 0.6 : 2 + rnd() * 2;
    const back = Math.round(x.cost * mult);
    s.cash += back;
    s.stats.profit += back - x.cost;
    if (back > x.cost) addXp(s, Math.min(80, (back - x.cost) / 10));
    return { name: x.name, icon: x.icon, cost: x.cost, back };
  });
}

// ---------- Trading rápido ----------

export function maybeOfferTrade(s: GameState, rnd: () => number) {
  if (!s.courses.includes('finance') || s.day < 4) return;
  if (s.tradeDay >= Math.floor(s.day)) return;
  if (rnd() < 0.22) s.tradeDay = Math.floor(s.day);
}

export function tradeAvailable(s: GameState): boolean {
  return s.tradeDay === Math.floor(s.day) && s.tradeUsed !== s.tradeDay;
}

export function tradeStakeMax(s: GameState): number {
  return Math.max(0, Math.min(Math.floor(s.cash), 200 + s.level * 150));
}

export function finishTrade(s: GameState, profit: number) {
  s.tradeUsed = s.tradeDay;
  s.cash += profit;
  s.stats.profit += profit;
  if (profit > 0) addXp(s, Math.min(60, 10 + profit / 10));
}

// ---------- Banco: préstamo para invertir y plazo fijo ----------

export const LOAN_WEEKLY = 0.015;
export const TERM_DAYS = 28;
export const TERM_RATE = 0.12; // anual: 3 veces la cuenta de ahorro

export function loanMax(s: GameState, worth: number): number {
  return Math.max(0, Math.floor((Math.max(0, worth) * 0.5 + s.level * 200) / 100) * 100);
}

export function takeLoan(s: GameState, amount: number, worth: number): Result {
  const room = loanMax(s, worth) - s.loan;
  if (amount <= 0 || amount > room) return no(`Solo te pueden prestar $${Math.max(0, room)} más.`, `They can only lend you $${Math.max(0, room)} more.`);
  s.loan += amount;
  s.cash += amount;
  return ok;
}

export function repayLoan(s: GameState, amount: number): Result {
  const pay = Math.min(amount, s.loan, s.cash);
  if (pay <= 0) return no('No tienes préstamo o efectivo para pagar.', 'No loan or no cash to pay.');
  s.loan -= pay;
  s.cash -= pay;
  if (s.loan < 0.5) s.loan = 0;
  return ok;
}

/** Interés semanal del préstamo (se suma a lo que debes). */
export function loanInterest(s: GameState): number {
  if (s.loan <= 0) return 0;
  const i = s.loan * LOAN_WEEKLY;
  s.loan += i;
  return i;
}

export function openTerm(s: GameState, amount: number): Result {
  if (amount < 100) return no('El mínimo es $100.', 'Minimum is $100.');
  if (s.cash < amount) return no('No te alcanza el efectivo.', 'Not enough cash.');
  s.cash -= amount;
  s.terms.push({ amount, start: Math.floor(s.day), end: Math.floor(s.day) + TERM_DAYS });
  return ok;
}

export function termInterest(t: { amount: number }): number {
  return Math.round(t.amount * TERM_RATE * (TERM_DAYS / 365) * 100) / 100;
}

/** Romper un plazo fijo antes: recuperas solo lo que pusiste. */
export function breakTerm(s: GameState, i: number): Result {
  const t = s.terms[i];
  if (!t) return no('No existe.', 'Not found.');
  s.cash += t.amount;
  s.terms.splice(i, 1);
  return ok;
}

/** Plazos que vencen hoy: pagan capital + interés al ahorro. */
export function matureTerms(s: GameState): number {
  const day = Math.floor(s.day);
  let paid = 0;
  s.terms = s.terms.filter((t) => {
    if (t.end > day) return true;
    const i = termInterest(t);
    s.savings += t.amount + i;
    s.stats.interest += i;
    paid += t.amount + i;
    return false;
  });
  return paid;
}

export function termsValue(s: GameState): number {
  return s.terms.reduce((a, t) => a + t.amount, 0);
}
