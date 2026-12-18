// Motor del juego: avanza el tiempo, mueve los precios, paga sueldos,
// cobra gastos y genera noticias. No sabe nada de la pantalla.

import {
  COURSE_BY_ID, EVENTS, EXPENSES, EXPENSE_CATS, JOB_BY_ID, LESSONS, NEWS_BAD, NEWS_GOOD,
  RUMORS_DOWN, RUMORS_UP, SECTORS, SECTOR_NEWS, STAGES, STOCKS, STOCK_BY_ID,
} from './data';
import type { ExpenseCat, GameState, Lang, NewsItem, Notice, SectorId, T, Tone } from './types';

export const TICKS_PER_DAY = 20;
export const DAYS_PER_YEAR = 360;
const DT_YEAR = 1 / (DAYS_PER_YEAR * TICKS_PER_DAY);
export const FEE = 1;
export const SAVINGS_RATE = 0.04;
export const DEBT_WEEKLY = 0.01;
const MAX_NEWS = 40;

// ---------- Azar con semilla (para poder guardar y repetir partidas) ----------

export function rand(s: GameState): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function gauss(s: GameState): number {
  const u = Math.max(rand(s), 1e-9);
  const v = rand(s);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function pick<X>(s: GameState, list: readonly X[]): X {
  return list[Math.floor(rand(s) * list.length)];
}

const between = (s: GameState, a: number, b: number) => a + (b - a) * rand(s);

// ---------- Partida nueva ----------

export function newGame(seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0, lang: Lang = 'es'): GameState {
  const s: GameState = {
    version: 1,
    rng: seed >>> 0,
    tick: 0,
    day: 0,
    cash: 0,
    savings: 0,
    debt: 0,
    stocks: {},
    holdings: {},
    jobId: 'courier_foot',
    jobDays: 0,
    courses: [],
    studying: null,
    expenses: { housing: 'parents', transport: 'foot', food: 'basic', leisure: 'none', insurance: 'none' },
    owned: [],
    wellbeing: 50,
    contacts: 0,
    news: [],
    nextNewsId: 1,
    nextNewsDay: 1,
    scheduled: [],
    regime: { kind: 'normal', until: 0 },
    netHistory: [0],
    week: emptyWeek(),
    lastWeek: null,
    learned: [],
    inbox: [],
    bestStage: 0,
    settings: { lang, edu: true, speed: 1 },
  };
  for (const d of STOCKS) {
    const p = d.basePrice * between(s, 0.85, 1.15);
    s.stocks[d.id] = { price: p, history: [p], intraday: [p], pending: 0, pendingTicks: 0 };
  }
  // 60 días de historia previa para que los gráficos no empiecen vacíos.
  for (let i = 1; i <= 60 * TICKS_PER_DAY; i++) {
    movePrices(s);
    if (i % TICKS_PER_DAY === 0) for (const d of STOCKS) s.stocks[d.id].history.push(s.stocks[d.id].price);
  }
  for (const d of STOCKS) s.stocks[d.id].intraday = [s.stocks[d.id].price];
  addNews(s, 'life', 'neutral', {
    es: 'Empiezas con $0 y un trabajo de repartidor. ¡A juntar tu primer sueldo!',
    en: 'You start with $0 and a delivery job. Time to earn your first paycheck!',
  });
  return s;
}

function emptyWeek() {
  return { salary: 0, dividends: 0, interest: 0, expenses: 0, surprise: 0 };
}

// ---------- Cálculos ----------

export function portfolioValue(s: GameState): number {
  let v = 0;
  for (const [id, h] of Object.entries(s.holdings)) v += h.shares * s.stocks[id].price;
  return v;
}

export function netWorth(s: GameState): number {
  return s.cash + s.savings + portfolioValue(s) - s.debt;
}

export function stageIndex(worth: number): number {
  let i = 0;
  STAGES.forEach((st, k) => { if (worth >= st.min) i = k; });
  return i;
}

export function weeklyCosts(s: GameState): number {
  return EXPENSE_CATS.reduce((sum, c) => sum + expenseOpt(s, c).cost, 0);
}

export function expenseOpt(s: GameState, cat: ExpenseCat) {
  const opts = EXPENSES[cat].options;
  return opts.find((o) => o.id === s.expenses[cat]) ?? opts[0];
}

export function wellbeingTarget(s: GameState): number {
  const sum = EXPENSE_CATS.reduce((t, c) => t + expenseOpt(s, c).well, 0);
  return clamp(50 + sum, 0, 100);
}

export function studySpeed(s: GameState): number {
  const bonus = expenseOpt(s, 'housing').study ?? 0;
  return (0.6 + s.wellbeing / 125) * (1 + bonus);
}

export function currentPay(s: GameState): number {
  const pay = JOB_BY_ID[s.jobId].pay;
  return s.studying ? Math.round(pay * 0.85) : pay;
}

/** Probabilidad de que los rumores sean verdad: mejora con contactos. */
export function rumorTruthChance(s: GameState): number {
  return clamp(0.4 + s.contacts * 0.01, 0.4, 0.75);
}

export function canInvest(s: GameState): boolean {
  return s.courses.includes('finance');
}

export function jobAvailable(s: GameState, id: string): boolean {
  const j = JOB_BY_ID[id];
  if (!j || j.soon) return false;
  if (j.needCourse && !s.courses.includes(j.needCourse)) return false;
  if (j.needItem && !s.owned.includes(j.needItem)) return false;
  if (j.needTransport && s.expenses.transport === 'foot') return false;
  return true;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

// ---------- Avisos y noticias ----------

export function tr(t: T, lang: Lang): string {
  return t[lang];
}

function fill(t: T, vars: Record<string, T>): T {
  const rep = (lang: Lang) => t[lang].replace(/\{(\w)\}/g, (_, k: string) => vars[k]?.[lang] ?? '');
  return { es: rep('es'), en: rep('en') };
}

function addNews(s: GameState, kind: NewsItem['kind'], tone: Tone, text: T, extra: Partial<NewsItem> = {}): NewsItem {
  const item: NewsItem = { id: s.nextNewsId++, day: Math.floor(s.day), kind, tone, text, ...extra };
  s.news.unshift(item);
  if (s.news.length > MAX_NEWS) s.news.length = MAX_NEWS;
  return item;
}

function notify(s: GameState, n: Notice) {
  s.inbox.push(n);
}

export function learn(s: GameState, concept: string) {
  if (s.learned.includes(concept)) return;
  s.learned.push(concept);
  const l = LESSONS[concept];
  if (s.settings.edu && l) notify(s, { kind: 'learn', title: l.title, text: l.text });
}

// ---------- Paso de tiempo ----------

/** Avanza un tick (1/20 de día). */
export function tick(s: GameState) {
  s.tick++;
  movePrices(s);
  const before = Math.floor(s.day);
  s.day = s.tick / TICKS_PER_DAY;
  if (Math.floor(s.day) > before) endOfDay(s);
}

function movePrices(s: GameState) {
  const r = s.regime.kind;
  const muExtra = r === 'boom' ? 0.9 : r === 'panic' ? -2.2 : 0;
  const sigMul = r === 'panic' ? 1.8 : r === 'boom' ? 1.2 : 1;
  const market = gauss(s) * 0.2 * Math.sqrt(DT_YEAR); // movimiento común a todas
  for (const d of STOCKS) {
    const st = s.stocks[d.id];
    const sigma = d.sigma * sigMul;
    let lr = (d.mu + muExtra * (0.5 + d.sigma) - 0.5 * sigma * sigma) * DT_YEAR + sigma * Math.sqrt(DT_YEAR) * gauss(s) + market;
    if (st.pendingTicks > 0) {
      const part = st.pending / st.pendingTicks;
      lr += part;
      st.pending -= part;
      st.pendingTicks--;
    }
    // Las empresas muy caídas tienden a recuperarse un poco (y las infladas a bajar).
    lr += -0.0004 * Math.log(st.price / d.basePrice);
    st.price = Math.max(0.5, st.price * Math.exp(lr));
    st.intraday.push(st.price);
    if (st.intraday.length > TICKS_PER_DAY + 1) st.intraday.shift();
  }
}

function endOfDay(s: GameState) {
  const day = Math.floor(s.day);

  for (const d of STOCKS) {
    const st = s.stocks[d.id];
    st.history.push(st.price);
    if (st.history.length > 120) st.history.shift();
    st.intraday = [st.price];
  }

  // Intereses del ahorro (diarios) y dividendos.
  if (s.savings > 0) {
    const i = s.savings * (SAVINGS_RATE / DAYS_PER_YEAR);
    s.savings += i;
    s.week.interest += i;
  }
  let div = 0;
  for (const [id, h] of Object.entries(s.holdings)) {
    const d = STOCK_BY_ID[id];
    if (d.dividend > 0) div += h.shares * s.stocks[id].price * (d.dividend / DAYS_PER_YEAR);
  }
  if (div > 0) {
    s.cash += div;
    s.week.dividends += div;
    learn(s, 'dividend');
  }

  // Estudios.
  if (s.studying) {
    const c = COURSE_BY_ID[s.studying.id];
    s.studying.progress += studySpeed(s);
    if (s.studying.progress >= c.days) {
      s.courses.push(c.id);
      s.studying = null;
      addNews(s, 'life', 'good', { es: `Terminaste el curso: ${c.name.es}`, en: `You finished: ${c.name.en}` });
      notify(s, { kind: 'good', text: { es: `¡Terminaste ${c.name.es}! ${c.desc.es}`, en: `You finished ${c.name.en}! ${c.desc.en}` } });
      if (c.id === 'finance') learn(s, 'stock');
    }
  }

  // Bienestar y enfermedad.
  s.wellbeing += (wellbeingTarget(s) - s.wellbeing) * 0.15;
  if (s.wellbeing < 30 && rand(s) < 0.06) {
    addNews(s, 'life', 'bad', { es: 'Te enfermaste: hoy no cobras.', en: 'You got sick: no pay today.' });
    learn(s, 'wellbeing');
  } else {
    // El sueldo se cobra por día trabajado; los gastos, cada 7 días.
    const pay = currentPay(s) / 7;
    s.cash += pay;
    s.week.salary += pay;
    s.jobDays++;
    if (s.jobDays === 1) learn(s, 'salary');
  }

  // Mercado: ciclos de euforia y pánico.
  updateRegime(s, day);
  // Noticias y rumores programados.
  if (day >= s.nextNewsDay) {
    generateNews(s);
    s.nextNewsDay = day + Math.ceil(between(s, 1, 3));
  }
  runScheduled(s, day);

  if (day % 7 === 0) endOfWeek(s);

  s.netHistory.push(netWorth(s));
  if (s.netHistory.length > 180) s.netHistory.shift();

  const st = stageIndex(netWorth(s));
  if (st > s.bestStage) {
    s.bestStage = st;
    const stage = STAGES[st];
    addNews(s, 'life', 'good', { es: `¡Nueva etapa: ${stage.name.es}!`, en: `New stage: ${stage.name.en}!` });
    notify(s, { kind: 'good', title: { es: `¡Ahora eres ${stage.name.es}!`, en: `You are now a ${stage.name.en}!` }, text: stage.life });
  }
}

function endOfWeek(s: GameState) {
  const salary = Math.round(s.week.salary);
  const costs = weeklyCosts(s);
  s.week.expenses += costs;
  s.cash -= costs;
  if (costs > 0) learn(s, 'expenses');

  // Gasto sorpresa.
  if (rand(s) < 0.22) {
    const surprises: T[] = [
      { es: 'Se rompió tu celular', en: 'Your phone broke' },
      { es: 'Visita al dentista', en: 'Dentist visit' },
      { es: 'Cumpleaños de tu mamá', en: "Your mom's birthday" },
      { es: 'Multa de tránsito', en: 'Traffic ticket' },
    ];
    const what = pick(s, surprises);
    let amount = Math.round(between(s, 40, 220));
    if (s.expenses.insurance === 'basic') amount = Math.round(amount * 0.2);
    s.cash -= amount;
    s.week.surprise += amount;
    addNews(s, 'life', 'bad', { es: `Gasto sorpresa: ${what.es} (-$${amount})`, en: `Surprise cost: ${what.en} (-$${amount})` });
  }

  // Contactos.
  s.contacts += EXPENSE_CATS.reduce((t, c) => t + (expenseOpt(s, c).contacts ?? 0), 0);

  // Deuda: intereses y pago automático.
  if (s.debt > 0) {
    s.debt *= 1 + DEBT_WEEKLY;
  }
  settleCash(s);

  s.lastWeek = s.week;
  s.week = emptyWeek();
  const net = s.lastWeek.salary + s.lastWeek.dividends + s.lastWeek.interest - s.lastWeek.expenses - s.lastWeek.surprise;
  addNews(s, 'life', net >= 0 ? 'good' : 'bad', {
    es: `Semana cerrada: sueldo $${salary}, gastos $${costs}.`,
    en: `Week closed: salary $${salary}, costs $${costs}.`,
  });
}

/** Si el efectivo queda negativo, se usa el ahorro y luego el banco presta. */
function settleCash(s: GameState) {
  if (s.cash < 0 && s.savings > 0) {
    const take = Math.min(s.savings, -s.cash);
    s.savings -= take;
    s.cash += take;
  }
  if (s.cash < 0) {
    s.debt += -s.cash;
    s.cash = 0;
    learn(s, 'debt');
  } else if (s.debt > 0 && s.cash > 0) {
    const pay = Math.min(s.debt, s.cash);
    s.debt -= pay;
    s.cash -= pay;
  }
}

function updateRegime(s: GameState, day: number) {
  if (s.regime.kind !== 'normal') {
    if (day >= s.regime.until) {
      s.regime = { kind: 'normal', until: day };
      addNews(s, 'event', 'neutral', EVENTS.calm);
    }
    return;
  }
  if (day < 10) return;
  const roll = rand(s);
  if (roll < 0.012) {
    s.regime = { kind: 'panic', until: day + Math.round(between(s, 3, 6)) };
    addNews(s, 'event', 'bad', EVENTS.panic);
    learn(s, 'panic');
  } else if (roll < 0.03) {
    s.regime = { kind: 'boom', until: day + Math.round(between(s, 4, 9)) };
    addNews(s, 'event', 'good', EVENTS.boom);
  }
}

function generateNews(s: GameState) {
  const day = Math.floor(s.day);
  const roll = rand(s);
  if (roll < 0.55) {
    const d = pick(s, STOCKS);
    const good = rand(s) < 0.55;
    const text = fill(pick(s, good ? NEWS_GOOD : NEWS_BAD), { n: d.name });
    const impact = (good ? 1 : -1) * between(s, 0.05, 0.14) * (0.6 + d.sigma);
    pushImpact(s, d.id, impact, 10);
    addNews(s, 'news', good ? 'good' : 'bad', text);
  } else if (roll < 0.75) {
    const sector = pick(s, Object.keys(SECTORS) as SectorId[]);
    const n = pick(s, SECTOR_NEWS);
    const impact = (n.tone === 'good' ? 1 : -1) * between(s, 0.04, 0.09);
    for (const d of STOCKS) if (d.sector === sector) pushImpact(s, d.id, impact, 14);
    addNews(s, 'news', n.tone, fill(n.text, { s: SECTORS[sector] }));
  } else {
    // Rumor: el precio se mueve por la emoción y en 2 días se sabe la verdad.
    const d = pick(s, STOCKS);
    const up = rand(s) < 0.6;
    const truth = rand(s) < rumorTruthChance(s);
    const text = fill(pick(s, up ? RUMORS_UP : RUMORS_DOWN), { n: d.name });
    const dir = up ? 1 : -1;
    pushImpact(s, d.id, dir * 0.05, 12);
    const hint = clamp((truth ? 0.65 : 0.35) + between(s, -0.2, 0.2), 0.05, 0.95);
    const item = addNews(s, 'rumor', 'neutral', text, { truth, hint });
    s.scheduled.push({
      day: day + 2,
      target: d.id,
      impact: truth ? dir * between(s, 0.12, 0.22) : -dir * between(s, 0.08, 0.14),
      ticks: 10,
      rumorId: item.id,
    });
    learn(s, 'rumor');
  }
}

function runScheduled(s: GameState, day: number) {
  const due = s.scheduled.filter((e) => e.day <= day);
  s.scheduled = s.scheduled.filter((e) => e.day > day);
  for (const e of due) {
    pushImpact(s, e.target, e.impact, e.ticks);
    if (e.rumorId != null) {
      const r = s.news.find((n) => n.id === e.rumorId);
      if (r) r.revealed = true;
      const d = STOCK_BY_ID[e.target];
      const truth = r?.truth ?? e.impact > 0;
      addNews(s, 'news', e.impact > 0 ? 'good' : 'bad', truth
        ? { es: `Confirmado: el rumor sobre ${d.name.es} era verdad`, en: `Confirmed: the ${d.name.en} rumor was true` }
        : { es: `Falso: el rumor sobre ${d.name.es} era mentira`, en: `Fake: the ${d.name.en} rumor was a lie` });
    }
  }
}

function pushImpact(s: GameState, id: string, impact: number, ticks: number) {
  const st = s.stocks[id];
  if (!st) return;
  st.pending += impact;
  st.pendingTicks = Math.max(st.pendingTicks, ticks);
}

// ---------- Acciones del jugador ----------

export type Result = { ok: true } | { ok: false; reason: T };

const NO_CASH: T = { es: 'No te alcanza el efectivo.', en: 'Not enough cash.' };
const ok: Result = { ok: true };

export function buy(s: GameState, id: string, qty: number): Result {
  if (!canInvest(s)) return { ok: false, reason: { es: 'Primero toma el curso Finanzas básicas.', en: 'Take the Money basics course first.' } };
  const st = s.stocks[id];
  qty = Math.floor(qty);
  if (!st || qty <= 0) return { ok: false, reason: { es: 'Cantidad inválida.', en: 'Invalid amount.' } };
  const total = st.price * qty + FEE;
  if (total > s.cash + 1e-9) return { ok: false, reason: NO_CASH };
  s.cash -= total;
  const h = (s.holdings[id] ??= { shares: 0, cost: 0 });
  h.shares += qty;
  h.cost += total;
  learn(s, 'commission');
  return ok;
}

export function maxBuy(s: GameState, id: string): number {
  const p = s.stocks[id].price;
  return Math.max(0, Math.floor((s.cash - FEE) / p));
}

export function sell(s: GameState, id: string, qty: number): Result {
  const h = s.holdings[id];
  qty = Math.floor(qty);
  if (!h || qty <= 0 || qty > h.shares) return { ok: false, reason: { es: 'No tienes esas acciones.', en: "You don't own those shares." } };
  const st = s.stocks[id];
  s.cash += st.price * qty - FEE;
  h.cost -= (h.cost / h.shares) * qty;
  h.shares -= qty;
  if (h.shares === 0) delete s.holdings[id];
  settleCash(s);
  return ok;
}

export function deposit(s: GameState, amount: number): Result {
  amount = Math.min(amount, s.cash);
  if (amount <= 0) return { ok: false, reason: NO_CASH };
  s.cash -= amount;
  s.savings += amount;
  learn(s, 'savings');
  return ok;
}

export function withdraw(s: GameState, amount: number): Result {
  amount = Math.min(amount, s.savings);
  if (amount <= 0) return { ok: false, reason: { es: 'No tienes ahorro.', en: 'No savings.' } };
  s.savings -= amount;
  s.cash += amount;
  settleCash(s);
  return ok;
}

export function payDebt(s: GameState): Result {
  if (s.debt <= 0) return ok;
  const pay = Math.min(s.debt, s.cash);
  if (pay <= 0) return { ok: false, reason: NO_CASH };
  s.debt -= pay;
  s.cash -= pay;
  return ok;
}

export function startCourse(s: GameState, id: string): Result {
  const c = COURSE_BY_ID[id];
  if (!c || s.courses.includes(id)) return { ok: false, reason: { es: 'Ya lo tienes.', en: 'Already done.' } };
  if (s.studying) return { ok: false, reason: { es: 'Ya estás estudiando otro curso.', en: 'You are already studying.' } };
  if (s.cash < c.cost) return { ok: false, reason: NO_CASH };
  s.cash -= c.cost;
  s.studying = { id, progress: 0 };
  return ok;
}

export function setJob(s: GameState, id: string): Result {
  if (!jobAvailable(s, id)) return { ok: false, reason: { es: 'Todavía no cumples los requisitos.', en: "You don't meet the requirements yet." } };
  if (s.jobId !== id) {
    s.jobId = id;
    s.jobDays = 0;
  }
  return ok;
}

export function setExpense(s: GameState, cat: ExpenseCat, id: string): Result {
  const opt = EXPENSES[cat].options.find((o) => o.id === id);
  if (!opt) return { ok: false, reason: { es: 'Opción inválida.', en: 'Invalid option.' } };
  if (opt.item && !s.owned.includes(opt.item.id)) {
    if (s.cash < opt.item.price) return { ok: false, reason: NO_CASH };
    s.cash -= opt.item.price;
    s.owned.push(opt.item.id);
  }
  s.expenses[cat] = id;
  // Si el trabajo actual ya no es posible (por ejemplo, vendiste la bici), vuelve al básico.
  if (!jobAvailable(s, s.jobId)) s.jobId = 'courier_foot';
  return ok;
}
