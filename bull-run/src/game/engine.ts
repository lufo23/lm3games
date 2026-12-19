// Motor del juego: avanza el tiempo, mueve los precios, paga sueldos,
// cobra gastos y genera noticias. No sabe nada de la pantalla.

import { addXp, levelPayBonus } from './progress';
import { addCareer, billsTotal, petUpkeep, rankBonus, RANKS } from './career';
import { CHATS, pickStory } from './life';
import { checkAlerts, closeCandle, loanInterest, matureTerms, maybeOfferIpo, maybeOfferTrade, resolveIpos, termsValue } from './invest';
import { dailySuspicion, getCaught, luxuryUpkeep, payFirm } from './wallst';
import {
  FURNITURE_SLOTS, JOBS, HOME_BY_ID, COURSE_BY_ID, DECO, DECO_FUN_BONUS, EVENTS, EXPENSES, FURNITURE, COFFEE_PER_DAY, COFFEE_PRICE, FIRST_WEEKDAY, GROUPS, MEAL_PRICE, SLEEP_FROM, SLEEP_UNTIL, EXPENSE_CATS, JOB_BY_ID, LESSONS, NEWS_BAD, NEWS_GOOD,
  RUMORS_DOWN, RUMORS_UP, SECTORS, SECTOR_NEWS, STAGES, STOCKS, STOCK_BY_ID,
} from './data';
import { EVENTS as LIFE_EVENTS, EVENT_BY_ID } from './events';
import { CHAPTERS, goalDone } from './chapters';
import { regionOf } from './regions';
import { CLOTH_BY_ID, STARTER_OUTFIT, STARTER_WARDROBE, outfitEffect } from './clothes';
import { MISSIONS, MISSION_BY_ID, OUTINGS_PER_DAY, OUTING_BY_ID, freshToday, isWeekend } from './weekend';
import type { PhoneFrom, PhoneOffer, ActivityKind, AssetGroup, ExpenseCat, StockDef, FurnitureSlot, GameState, Lang, NewsItem, Notice, SectorId, T, Tone } from './types';

/** 1 tick = 10 minutos del juego. */
export const TICKS_PER_DAY = 144;
export const MINUTES_PER_TICK = 10;
/** El día del juego empieza a las 7:00. */
export const DAY_START_MIN = 7 * 60;
export const DAYS_PER_YEAR = 360;
const DT_YEAR = 1 / (DAYS_PER_YEAR * TICKS_PER_DAY);
export const FEE = 1;
export const SAVINGS_RATE = 0.04;
export const DEBT_WEEKLY = 0.01;
/** Si tu deuda pasa de esto, pierdes (bancarrota). */
export const BANKRUPT_DEBT = 1000;
export const HOSPITAL_BILL = 150;
export const FRIDGE_MAX = 3;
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
    version: 2,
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
    needs: { hunger: 80, energy: 85, fun: 70, health: 100 },
    furniture: { bed: 0, kitchen: 0, sofa: 0, desk: 0 },
    deco: [],
    avatar: { name: '', skin: 1, hair: 0, hairStyle: 0, shirt: 0, pants: 0, body: 'm', outfit: { ...STARTER_OUTFIT } },
    wardrobe: [...STARTER_WARDROBE],
    activity: null,
    shifts: 0,
    tutorial: 0,
    stats: { meals: 0, sleeps: 0, pcUses: 0, moved: false, missions: 0, outings: 0, gigs: 0, paydays: 0, bestMult: 0, hospital: 0, maxWorth: 0, profit: 0, dividends: 0, casesOpened: 0, caught: 0, interest: 0 },
    chapter: 0,
    region: 'na',
    priceIndex: 1,
    payIndex: 1,
    won: false,
    wonSeen: false,
    unlocked: [],
    pendingPay: 0,
    workMult: 1,
    coffeeToday: 0,
    shiftDay: -1,
    event: null,
    loans: [],
    seenEvents: [],
    autopilot: false,
    autoUntil: 0,
    lastPayWeek: -1,
    fridge: 3,
    phone: [],
    nextMsgId: 1,
    referrals: [],
    lastMomGift: -99,
    gameOver: false,
    mission: { id: 'mini120', done: false },
    today: freshToday(),
    outing: null,
    crisis: null,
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
    favs: [],
    alerts: [],
    ipoOffer: null,
    ipos: [],
    tradeDay: -1,
    tradeUsed: -1,
    loan: 0,
    terms: [],
    luxury: [],
    fame: 0,
    suspicion: 0,
    dirty: 0,
    partyWeek: -1,
    firm: null,
    level: 1,
    xp: 0,
    cases: { normal: 0, gold: 0 },
    levelUps: [],
    jobRank: 0,
    jobScore: 0,
    interviewBlock: {},
    visitor: null,
    origin: 'street',
    promo: null,
    settings: { lang, edu: true, speed: 1, music: true, sfx: true, musicVol: 70, sfxVol: 80, startSpeed: 1, bigText: false, joystick: 'auto' },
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
    es: 'Empiezas desde abajo, en casa de tus papás. Sal por la puerta para ir a trabajar.',
    en: "You start from the bottom, at your parents' place. Head out the door to go to work.",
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
  return s.cash + s.savings + termsValue(s) + portfolioValue(s) + homeValue(s) - s.debt - s.loan;
}

export function stageIndex(worth: number): number {
  let i = 0;
  STAGES.forEach((st, k) => { if (worth >= st.min) i = k; });
  return i;
}

export function weeklyCosts(s: GameState): number {
  return EXPENSE_CATS.reduce((sum, c) => sum + optCost(s, expenseOpt(s, c).cost), 0) + luxuryUpkeep(s) + billsTotal(s, priceMult(s)) + petUpkeep(s, priceMult(s));
}

/** Cuánto cuestan las cosas donde vives (continente e inflación). */
export function priceMult(s: GameState): number {
  return regionOf(s.region).price * (s.priceIndex || 1);
}

/** Precio de un gasto semanal o alquiler, ajustado a donde vives. */
export function optCost(s: GameState, base: number): number {
  return Math.round(base * priceMult(s));
}

export function expenseOpt(s: GameState, cat: ExpenseCat) {
  const opts = EXPENSES[cat].options;
  return opts.find((o) => o.id === s.expenses[cat]) ?? opts[0];
}

export function wellbeingTarget(s: GameState): number {
  const sum = EXPENSE_CATS.reduce((t, c) => t + expenseOpt(s, c).well, 0);
  return clamp(50 + sum, 0, 100);
}

export function power(s: GameState, slot: FurnitureSlot): number {
  return FURNITURE[slot].levels[s.furniture[slot]]?.power ?? 1;
}

/** Horas de curso que avanzas por hora de estudio. */
export function studySpeed(s: GameState): number {
  return (0.6 + s.wellbeing / 125) * power(s, 'desk') * (1 + outfitEffect(s.avatar.outfit).study) * regionOf(s.region).study;
}

export function courseHours(id: string): number {
  return COURSE_BY_ID[id].days * 3;
}

/** Sueldo semanal (5 turnos). */
export function currentPay(s: GameState): number {
  return jobPay(s, s.jobId);
}

/** Sueldo semanal de un trabajo donde vives (continente e inflación). */
export function jobPay(s: GameState, id: string): number {
  return Math.round((JOB_BY_ID[id]?.pay ?? 0) * regionOf(s.region).pay * (s.payIndex || 1));
}

export function shiftPay(s: GameState): number {
  return Math.round((currentPay(s) / 5) * (1 + outfitEffect(s.avatar.outfit).pay + levelPayBonus(s.level ?? 1) + rankBonus(s)));
}

/** Minutos del reloj (0 a 1439). */
export function clockMinutes(s: GameState): number {
  return (DAY_START_MIN + s.tick * MINUTES_PER_TICK) % 1440;
}

export function seesRumorOdds(s: GameState): boolean {
  return s.courses.includes('news') || s.furniture.desk >= 2;
}

/** Probabilidad de que los rumores sean verdad: mejora con contactos. */
export function rumorTruthChance(s: GameState): number {
  return clamp(0.4 + s.contacts * 0.01, 0.4, 0.75);
}

export function canInvest(s: GameState): boolean {
  return s.courses.includes('finance');
}

/** A qué grupo de desbloqueo pertenece cada inversión. */
export function groupOf(d: StockDef): AssetGroup {
  if (d.kind === 'crypto') return 'crypto';
  if (d.kind === 'commodity') return 'commodity';
  return d.risk >= 3 ? 'risky' : 'safe';
}

export function groupOpen(s: GameState, g: AssetGroup): boolean {
  const def = GROUPS.find((x) => x.id === g)!;
  if (def.course && !s.courses.includes(def.course)) return false;
  return s.unlocked.includes(g) || def.worth <= 0 || netWorth(s) >= def.worth;
}

/** Revisa si se desbloqueó un grupo nuevo (queda desbloqueado para siempre). */
/** Revisa si se cumplieron las 3 metas del capítulo actual y da el premio. */
export function checkChapter(s: GameState) {
  const ch = CHAPTERS[s.chapter];
  if (!ch) return;
  const w = netWorth(s);
  if (!ch.goals.every((g) => goalDone(g, s, w))) return;
  s.cash += ch.rewardCash;
  ch.reward?.(s);
  s.cases.gold++;
  addXp(s, 150);
  const n = s.chapter + 1;
  s.chapter = n;
  if (n >= CHAPTERS.length) {
    s.won = true;
    addNews(s, 'life', 'good', { es: '¡Eres millonario! Ganaste el juego.', en: "You're a millionaire! You won the game." });
    return;
  }
  const next = CHAPTERS[n];
  addNews(s, 'life', 'good', { es: `Capítulo ${n} completado: ${ch.title.es}`, en: `Chapter ${n} complete: ${ch.title.en}` });
  notify(s, {
    kind: 'good',
    title: { es: `¡Capítulo ${n} completado!`, en: `Chapter ${n} complete!` },
    text: {
      es: `Premio: ${ch.rewardText.es}. Ahora, capítulo ${n + 1}: ${next.title.es}. ${next.story.es}`,
      en: `Reward: ${ch.rewardText.en}. Next, chapter ${n + 1}: ${next.title.en}. ${next.story.en}`,
    },
  });
}

function checkUnlocks(s: GameState) {
  for (const g of GROUPS) {
    if (s.unlocked.includes(g.id) || !groupOpen(s, g.id)) continue;
    s.unlocked.push(g.id);
    if (g.id === 'safe') continue;
    addNews(s, 'life', 'good', { es: `Desbloqueaste: ${g.name.es}`, en: `Unlocked: ${g.name.en}` });
    notify(s, { kind: 'good', title: { es: `¡Desbloqueaste ${g.name.es}!`, en: `You unlocked ${g.name.en}!` }, text: {
      es: 'Ya puedes invertir en ellas desde el Mercado de tu PC. Más ganancia posible, más riesgo.',
      en: 'You can now invest in them from the Market on your PC. More possible gain, more risk.',
    } });
  }
}

export function jobAvailable(s: GameState, id: string): boolean {
  const j = JOB_BY_ID[id];
  if (!j || j.soon) return false;
  if (j.needCourse && !s.courses.includes(j.needCourse) && !(j.altContacts && s.contacts >= j.altContacts) && !s.referrals?.includes(id)) return false;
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

/** Avanza un tick (10 minutos del juego). */
export function tick(s: GameState) {
  if (s.gameOver) return;
  s.tick++;
  movePrices(s);
  lifeTick(s);
  if (s.autopilot && (!s.activity || s.activity.kind === 'pc')) autoStep(s);
  checkMission(s, false);
  // Viernes 20:00: día de pago (si no se pagó ya al terminar el turno).
  if (weekday(s) === 4 && clockMinutes(s) === 20 * 60 && s.lastPayWeek !== weekNo(Math.floor(s.day)) && !(s.activity?.kind === 'work')) endOfWeek(s);
  // Eventos de noche (21:00).
  if (clockMinutes(s) === 21 * 60 && !s.event && !s.crisis && s.day >= 2 && rand(s) < 0.3 && (!s.activity || s.activity.kind === 'pc' || s.activity.kind === 'tv' || s.activity.kind === 'game')) {
    const pool = LIFE_EVENTS.filter((e) => e.time === 'night' && (!e.once || !s.seenEvents.includes(e.id)) && (!e.when || e.when(s)));
    if (pool.length) {
      const e = pick(s, pool);
      s.event = e.id;
      if (e.once) s.seenEvents.push(e.id);
      s.autopilot = false;
    }
  }
  if (s.tick % 6 === 0) {
    checkUnlocks(s);
    checkChapter(s);
    for (const a of checkAlerts(s)) {
      const d = STOCK_BY_ID[a.id];
      notify(s, { kind: 'info', text: { es: `🔔 Alerta: ${d.name.es} llegó a $${a.price}`, en: `🔔 Alert: ${d.name.en} reached $${a.price}` } });
    }
    s.stats.maxWorth = Math.max(s.stats.maxWorth, netWorth(s));
    if (s.debt > BANKRUPT_DEBT) goBankrupt(s);
  }
  const before = Math.floor(s.day);
  s.day = s.tick / TICKS_PER_DAY;
  if (Math.floor(s.day) > before) endOfDay(s);
}

function movePrices(s: GameState) {
  const r = s.regime.kind;
  const muExtra = r === 'boom' ? 0.9 : r === 'panic' ? -2.2 : 0;
  const sigMul = r === 'panic' ? 1.8 : r === 'boom' ? 1.2 : 1;
  const reg = regionOf(s.region);
  const market = gauss(s) * 0.2 * Math.sqrt(DT_YEAR); // movimiento común a todas
  for (const d of STOCKS) {
    const st = s.stocks[d.id];
    const sigma = d.sigma * sigMul * reg.sigma;
    const extra = reg.mu + (d.haven ? (r === 'panic' ? 1.2 : r === 'boom' ? -0.2 : 0) : muExtra * (0.5 + Math.min(d.sigma, 1)));
    let lr = (d.mu + extra - 0.5 * sigma * sigma) * DT_YEAR + sigma * Math.sqrt(DT_YEAR) * gauss(s) + market;
    if (st.pendingTicks > 0) {
      const part = st.pending / st.pendingTicks;
      lr += part;
      st.pending -= part;
      st.pendingTicks--;
    }
    // Las empresas muy caídas tienden a recuperarse un poco (y las infladas a bajar).
    lr += ((-0.0004 * 20) / TICKS_PER_DAY) * Math.log(st.price / d.basePrice);
    st.price = Math.max(d.kind === 'crypto' ? 0.01 : 0.5, st.price * Math.exp(lr));
    st.intraday.push(st.price);
    if (st.intraday.length > TICKS_PER_DAY + 1) st.intraday.shift();
  }
}

function endOfDay(s: GameState) {
  const day = Math.floor(s.day);

  for (const d of STOCKS) {
    const st = s.stocks[d.id];
    closeCandle(s, d.id);
    st.history.push(st.price);
    if (st.history.length > 120) st.history.shift();
    st.intraday = [st.price];
  }

  // Intereses del ahorro (diarios) y dividendos.
  if (s.savings > 0) {
    const i = s.savings * ((SAVINGS_RATE * regionOf(s.region).bank) / DAYS_PER_YEAR);
    s.savings += i;
    s.week.interest += i;
    s.stats.interest += i;
  }
  let div = 0;
  for (const [id, h] of Object.entries(s.holdings)) {
    const d = STOCK_BY_ID[id];
    if (d.dividend > 0) div += h.shares * s.stocks[id].price * (d.dividend / DAYS_PER_YEAR);
  }
  if (div > 0) {
    s.cash += div;
    s.week.dividends += div;
    s.stats.dividends += div;
    learn(s, 'dividend');
  }

  // Bienestar: mezcla de tus gastos y de cómo están tus necesidades.
  const needsAvg = (s.needs.hunger + s.needs.energy + s.needs.fun) / 3;
  s.wellbeing += ((wellbeingTarget(s) + needsAvg) / 2 - s.wellbeing) * 0.3;
  if (s.wellbeing < 30 && rand(s) < 0.15) {
    s.needs.energy = Math.max(0, s.needs.energy - 25);
    addNews(s, 'life', 'bad', { es: 'Te sientes enfermo: perdiste energía.', en: 'You feel sick: you lost energy.' });
    learn(s, 'wellbeing');
  }

  // Mercado: ciclos de euforia y pánico.
  updateRegime(s, day);
  // Noticias y rumores programados.
  if (day >= s.nextNewsDay) {
    generateNews(s);
    s.nextNewsDay = day + Math.ceil(between(s, 1, 3));
  }
  runScheduled(s, day);

  // Misiones que se revisan al cerrar el día; luego se reinician los contadores.
  checkMission(s, true);
  s.coffeeToday = 0;
  s.today = freshToday();
  // Préstamos a amigos que vencen hoy.
  for (const l of s.loans.filter((x) => x.day <= day)) {
    if (l.repay) {
      s.cash += l.amount;
      addNews(s, 'life', 'good', { es: `Tu primo te devolvió $${l.amount}. ¡Cumplió!`, en: `Your cousin paid you back $${l.amount}!` });
    } else {
      addNews(s, 'life', 'bad', { es: 'Tu primo no te devolvió el dinero… y no contesta.', en: "Your cousin didn't pay you back… and won't answer." });
    }
  }
  s.loans = s.loans.filter((x) => x.day > day);
  // Salidas a bolsa, trading rápido y plazos fijos.
  for (const r of resolveIpos(s, () => rand(s))) {
    const up = r.back >= r.cost;
    addNews(s, 'life', up ? 'good' : 'bad', { es: `${r.icon} ${r.name.es} salió a bolsa: tus $${r.cost} ahora valen $${r.back}`, en: `${r.icon} ${r.name.en} went public: your $${r.cost} is now $${r.back}` });
    notify(s, { kind: up ? 'good' : 'bad', title: { es: up ? '¡Salida a bolsa exitosa!' : 'La salida a bolsa salió mal', en: up ? 'Great IPO!' : 'The IPO went badly' }, text: {
      es: `${r.icon} ${r.name.es} empezó a cotizar. Pusiste $${r.cost} y recibes $${r.back} (${up ? '+' : ''}${Math.round((r.back / r.cost - 1) * 100)}%).`,
      en: `${r.icon} ${r.name.en} started trading. You put in $${r.cost} and get $${r.back} (${up ? '+' : ''}${Math.round((r.back / r.cost - 1) * 100)}%).`,
    } });
  }
  if (s.ipoOffer && s.ipoOffer.until < day) s.ipoOffer = null;
  maybeOfferIpo(s, () => rand(s));
  maybeOfferTrade(s, () => rand(s));
  const matured = matureTerms(s);
  if (matured > 0) notify(s, { kind: 'good', text: { es: `Tu plazo fijo venció: pasaron $${Math.round(matured)} a tu ahorro.`, en: `Your term deposit matured: $${Math.round(matured)} moved to savings.` } });
  // Sospecha de las autoridades por tratos turbios.
  const sus = dailySuspicion(s, () => rand(s));
  if (sus === 'warning') {
    sendMsg(s, 'sec', { es: 'Comisión de Valores: estamos revisando operaciones raras de tu cuenta. No hagas nada sospechoso.', en: 'Securities Commission: we are reviewing strange trades on your account. Do nothing suspicious.' });
  } else if (sus === 'caught') {
    const fine = getCaught(s);
    addNews(s, 'life', 'bad', { es: `¡Te investigaron por tratos turbios! Multa de $${fine}`, en: `You were investigated for shady deals! $${fine} fine` });
    notify(s, { kind: 'bad', title: { es: '¡Te atrapó la Comisión de Valores!', en: 'The Securities Commission caught you!' }, text: {
      es: `Descubrieron tus tratos turbios. Pagas una multa de $${fine}, pierdes fama y la mitad de tus corredores se van. Lo que ganaste no valió la pena.`,
      en: `They found your shady deals. You pay a $${fine} fine, lose fame and half your brokers quit. It was not worth it.`,
    } });
    learn(s, 'insider');
  }
  // Decisiones de la vida real.
  if (!s.event && day >= 1 && rand(s) < 0.3) {
    const pool = LIFE_EVENTS.filter((e) => e.time !== 'night' && (!e.once || !s.seenEvents.includes(e.id)) && (!e.when || e.when(s)));
    if (pool.length) {
      const e = pick(s, pool);
      s.event = e.id;
      if (e.once) s.seenEvents.push(e.id);
    }
  }
  // Noticia grande del mercado sobre algo que tienes: ¿vendes o aguantas?
  const held = Object.keys(s.holdings);
  if (!s.event && !s.crisis && held.length && rand(s) < 0.12 * regionOf(s.region).crisis) startCrisis(s, pick(s, held));
  if (s.event || s.crisis || day >= s.autoUntil) s.autopilot = false;
  // Mensajes y ofertas al celular.
  dailyPhone(s, day);
  // Misión nueva para el día que empieza.
  const pool = MISSIONS.filter((m) => !!m.weekend === isWeekend(day) && (!m.when || m.when(s)) && m.id !== s.mission?.id);
  s.mission = pool.length ? { id: pick(s, pool).id, done: false } : null;
  // Por si el viernes no se pagó (partidas viejas o turnos hasta tarde).
  if (weekdayOf(day - 1) === 4 && s.lastPayWeek !== weekNo(day - 1)) endOfWeek(s);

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

export function weekNo(day: number): number {
  return Math.floor((FIRST_WEEKDAY + day) / 7);
}

export function weekdayOf(day: number): number {
  return (FIRST_WEEKDAY + day) % 7;
}

/** Día de la semana de hoy (0 = lunes ... 6 = domingo). */
export function weekday(s: GameState): number {
  return weekdayOf(Math.floor(s.day));
}

function endOfWeek(s: GameState) {
  const payDay = weekdayOf(Math.floor(s.day)) === 5 ? Math.floor(s.day) - 1 : Math.floor(s.day);
  s.lastPayWeek = weekNo(payDay);
  s.stats.paydays++;
  const cash0 = s.cash, debt0 = s.debt, sav0 = s.savings;
  const salary = Math.round(s.pendingPay);
  s.cash += salary;
  s.pendingPay = 0;
  if (salary > 0) {
    addNews(s, 'life', 'good', { es: `Cobraste sueldo pendiente: +$${salary}`, en: `You got pending pay: +$${salary}` });
  }
  const costs = weeklyCosts(s);
  // Inflación: después de pagar, los precios (y un poco los sueldos) suben.
  const reg = regionOf(s.region);
  if (reg.inflation > 0) {
    s.priceIndex = (s.priceIndex || 1) * (1 + reg.inflation);
    s.payIndex = (s.payIndex || 1) * (1 + reg.payRaise);
    addNews(s, 'life', 'bad', { es: `Inflación: los precios subieron ${(reg.inflation * 100).toFixed(1)}% esta semana`, en: `Inflation: prices rose ${(reg.inflation * 100).toFixed(1)}% this week` });
    learn(s, 'inflation');
  }
  s.week.expenses += costs;
  s.cash -= costs;
  if (costs > 0) learn(s, 'expenses');

  // Gasto sorpresa.
  let surprise = 0, surpriseWhat: T | null = null;
  if (s.day >= 7 && rand(s) < 0.22) {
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
    surprise = amount;
    surpriseWhat = what;
    addNews(s, 'life', 'bad', { es: `Gasto sorpresa: ${what.es} (-$${amount})`, en: `Surprise cost: ${what.en} (-$${amount})` });
  }

  // Contactos.
  s.contacts += EXPENSE_CATS.reduce((t, c) => t + (expenseOpt(s, c).contacts ?? 0), 0);
  s.contacts += Math.floor(s.fame / 25);
  // Préstamo para invertir: su interés crece cada semana.
  const li = loanInterest(s);
  // Tu firma de corredores.
  const firmProfit = s.firm ? payFirm(s, () => rand(s)) : 0;
  if (s.firm) {
    s.week.salary += Math.max(0, firmProfit);
    addNews(s, 'life', firmProfit >= 0 ? 'good' : 'bad', { es: `Tu firma ganó $${firmProfit} esta semana`, en: `Your firm made $${firmProfit} this week` });
  }

  // Deuda: intereses y pago automático.
  if (s.debt > 0) {
    s.debt *= 1 + DEBT_WEEKLY;
  }
  settleCash(s);

  if (s.debt > 300) sendMsg(s, 'bank', { es: `Banco: tu deuda es de $${Math.round(s.debt)}. Recuerda que crece 1% cada semana. Si pasa de $${BANKRUPT_DEBT}, quiebras.`, en: `Bank: your debt is $${Math.round(s.debt)}. It grows 1% a week. Over $${BANKRUPT_DEBT}, you go bankrupt.` });
  if (s.debt > BANKRUPT_DEBT / 2) {
    addNews(s, 'life', 'bad', { es: `¡Cuidado! Debes $${Math.round(s.debt)}. Si pasas de $${BANKRUPT_DEBT}, pierdes.`, en: `Careful! You owe $${Math.round(s.debt)}. Over $${BANKRUPT_DEBT}, you lose.` });
  }
  // Resumen del día de pago en una ventana.
  const lines: [string, string][] = [];
  const mm = (n: number) => `$${Math.round(n)}`;
  lines.push([`Ganaste esta semana: ${mm(s.week.salary)}`, `Earned this week: ${mm(s.week.salary)}`]);
  if (costs > 0) lines.push([`Gastos de la semana: -${mm(costs)}`, `Weekly costs: -${mm(costs)}`]);
  if (surpriseWhat) lines.push([`Gasto sorpresa (${surpriseWhat.es}): -${mm(surprise)}`, `Surprise (${surpriseWhat.en}): -${mm(surprise)}`]);
  if (s.savings < sav0 - 0.5) lines.push([`Sacado de tus ahorros: ${mm(sav0 - s.savings)}`, `Taken from savings: ${mm(sav0 - s.savings)}`]);
  if (debt0 > 0 && s.debt < debt0) lines.push([`Pagaste deuda: ${mm(debt0 - s.debt)}`, `Debt paid: ${mm(debt0 - s.debt)}`]);
  if (s.debt > debt0 + 0.5) lines.push([`Nueva deuda: ${mm(s.debt - debt0)}`, `New debt: ${mm(s.debt - debt0)}`]);
  if (s.firm) lines.push([`Tu firma: ${firmProfit >= 0 ? '+' : '-'}${mm(Math.abs(firmProfit))}`, `Your firm: ${firmProfit >= 0 ? '+' : '-'}${mm(Math.abs(firmProfit))}`]);
  if (li > 0) lines.push([`Interés del préstamo: +${mm(li)} (debes ${mm(s.loan)})`, `Loan interest: +${mm(li)} (you owe ${mm(s.loan)})`]);
  { const b = billsTotal(s, priceMult(s)); if (b > 0) lines.push([`Cuentas (luz, agua, internet, celular): -${mm(b)}`, `Bills (power, water, internet, phone): -${mm(b)}`]); }
  if (petUpkeep(s, priceMult(s)) > 0) lines.push([`Comida del gato: -${mm(petUpkeep(s, priceMult(s)))}`, `Cat food: -${mm(petUpkeep(s, priceMult(s)))}`]);
  if (luxuryUpkeep(s) > 0) lines.push([`Mantenimiento de lujos: -${mm(luxuryUpkeep(s))}`, `Luxury upkeep: -${mm(luxuryUpkeep(s))}`]);
  lines.push([`Efectivo: ${mm(cash0)} → ${mm(s.cash)}`, `Cash: ${mm(cash0)} → ${mm(s.cash)}`]);
  notify(s, { kind: s.cash >= cash0 ? 'good' : 'bad', title: { es: 'Cierre de la semana', en: 'End of the week' }, text: { es: lines.map((l) => l[0]).join(' · '), en: lines.map((l) => l[1]).join(' · ') } });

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
    // Se paga automáticamente la mitad de tu efectivo, para que te quede para comer.
    const pay = Math.min(s.debt, Math.floor(s.cash / 2));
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
  const g = GROUPS.find((x) => x.id === groupOf(STOCK_BY_ID[id]))!;
  if (!groupOpen(s, g.id)) return { ok: false, reason: { es: `Bloqueado. Necesitas: ${g.need.es}.`, en: `Locked. You need: ${g.need.en}.` } };
  qty = Math.floor(qty);
  if (!st || qty <= 0) return { ok: false, reason: { es: 'Cantidad inválida.', en: 'Invalid amount.' } };
  const total = st.price * qty + FEE;
  if (total > s.cash + 1e-9) return { ok: false, reason: NO_CASH };
  s.cash -= total;
  const h = (s.holdings[id] ??= { shares: 0, cost: 0 });
  h.shares += qty;
  h.cost += total;
  s.today.buys++;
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
  const costPart = (h.cost / h.shares) * qty;
  s.stats.profit += st.price * qty - FEE - costPart;
  addXp(s, Math.max(2, Math.min(60, (st.price * qty - FEE - costPart) / 4)));
  h.cost -= costPart;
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
  s.today.deposit += amount;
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
  if (s.studying) return { ok: false, reason: { es: 'Ya estás inscrito en otro curso.', en: 'You are already enrolled in a course.' } };
  if (s.cash < c.cost) return { ok: false, reason: NO_CASH };
  s.cash -= c.cost;
  s.studying = { id, progress: 0 };
  notify(s, { kind: 'info', text: { es: `Te inscribiste en ${c.name.es}. Estudia en tu escritorio: necesitas ${courseHours(id)} horas.`, en: `You enrolled in ${c.name.en}. Study at your desk: you need ${courseHours(id)} hours.` } });
  return ok;
}

export function setJob(s: GameState, id: string): Result {
  if (!jobAvailable(s, id)) return { ok: false, reason: { es: 'Todavía no cumples los requisitos.', en: "You don't meet the requirements yet." } };
  if (s.jobId !== id) {
    s.jobId = id;
    s.jobDays = 0;
    s.jobRank = 0;
    s.jobScore = 0;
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

// ---------- Vida en la casa: necesidades y actividades ----------

const clampNeed = (x: number) => clamp(x, 0, 100);

export interface ActivityDef {
  ticks: number;
  /** Se adelanta el reloj rápido mientras dura. */
  fast: boolean;
  label: T;
}

export function activityDef(s: GameState, kind: ActivityKind): ActivityDef {
  switch (kind) {
    case 'sleep': {
      // Duerme hasta las 7:00 (mínimo 4 horas).
      const now = clockMinutes(s);
      let mins = (DAY_START_MIN - now + 1440) % 1440;
      if (mins < 240) mins += 1440;
      if (mins > 12 * 60) mins = 8 * 60;
      return { ticks: Math.round(mins / MINUTES_PER_TICK), fast: true, label: { es: 'Durmiendo', en: 'Sleeping' } };
    }
    case 'nap': return { ticks: 12, fast: true, label: { es: 'Siesta', en: 'Napping' } };
    case 'eat': return { ticks: 3, fast: false, label: { es: 'Comiendo', en: 'Eating' } };
    case 'tv': return { ticks: 6, fast: false, label: { es: 'Viendo TV', en: 'Watching TV' } };
    case 'work': return { ticks: 48, fast: true, label: { es: 'Trabajando', en: 'Working' } };
    case 'study': return { ticks: 12, fast: true, label: { es: 'Estudiando', en: 'Studying' } };
    case 'pc': return { ticks: 1_000_000, fast: false, label: { es: 'Usando la PC', en: 'Using the PC' } };
    case 'coffee': return { ticks: 1, fast: false, label: { es: 'Tomando café', en: 'Having coffee' } };
    case 'shower': return { ticks: 3, fast: false, label: { es: 'Duchándote', en: 'Showering' } };
    case 'relax': return { ticks: 6, fast: false, label: { es: 'Descansando en el balcón', en: 'Relaxing on the balcony' } };
    case 'gym': return { ticks: 6, fast: false, label: { es: 'Haciendo ejercicio', en: 'Working out' } };
    case 'game': return { ticks: 6, fast: false, label: { es: 'Jugando en la consola', en: 'Playing on the console' } };
    case 'pet': return { ticks: 3, fast: false, label: { es: 'Jugando con tu gato', en: 'Playing with your cat' } };
    case 'hospital': return { ticks: TICKS_PER_DAY * 2, fast: true, label: { es: 'En el hospital', en: 'In hospital' } };
    case 'out': {
      const o = OUTING_BY_ID[s.outing ?? ''];
      return { ticks: (o?.hours ?? 3) * 6, fast: true, label: o?.gig ? { es: 'En el cachuelo', en: 'At the side gig' } : { es: 'De salida', en: 'Out' } };
    }
  }
}

export function startActivity(s: GameState, kind: ActivityKind): Result {
  if (s.activity) return { ok: false, reason: { es: 'Ya estás haciendo algo.', en: 'You are busy.' } };
  const n = s.needs;
  if (kind === 'work') {
    const r = canStartWork(s);
    if (!r.ok) return r;
    s.shiftDay = Math.floor(s.day);
  }
  if (kind === 'study' && !s.studying) return { ok: false, reason: { es: 'Primero inscríbete en un curso desde la PC.', en: 'Enroll in a course from the PC first.' } };
  if (kind === 'study' && n.energy < 15) return { ok: false, reason: { es: 'Estás muy cansado para estudiar.', en: 'Too tired to study.' } };
  const place = kind === 'shower' ? 'shower' : kind === 'relax' ? 'balcony' : kind === 'gym' ? 'gym' : null;
  if (place && !homeHas(s, place)) return { ok: false, reason: { es: 'Tu casa no tiene eso. Múdate a una más grande.', en: "Your home doesn't have that. Move to a bigger one." } };
  if (kind === 'game' && !s.owned.includes('console')) return { ok: false, reason: { es: 'Primero compra una consola en la Tienda de la PC.', en: 'Buy a console in the PC Shop first.' } };
  if (kind === 'pet' && !s.owned.includes('cat')) return { ok: false, reason: { es: 'No tienes mascota.', en: 'You have no pet.' } };
  if (kind === 'gym' && n.energy < 20) return { ok: false, reason: { es: 'Estás muy cansado para hacer ejercicio.', en: 'Too tired to work out.' } };
  if (kind === 'eat' && n.hunger > 95) return { ok: false, reason: { es: 'No tienes hambre.', en: "You're not hungry." } };
  if ((kind === 'sleep' || kind === 'nap') && n.energy > 90) return { ok: false, reason: { es: 'No tienes sueño.', en: "You're not sleepy." } };
  if (kind === 'sleep' && !isNight(s)) return { ok: false, reason: { es: 'Solo puedes dormir de noche (de 20:00 a 5:00). De día puedes tomar una siesta pagada.', en: 'You can only sleep at night (20:00 to 5:00). During the day you can take a paid nap.' } };
  if (kind === 'nap') return { ok: false, reason: { es: 'De día no se duerme: toma un café.', en: 'No sleeping during the day: have a coffee.' } };
  if (kind === 'coffee') {
    if (s.coffeeToday >= COFFEE_PER_DAY) return { ok: false, reason: { es: 'Ya tomaste 3 cafés hoy. Necesitas dormir.', en: 'You had 3 coffees today. You need sleep.' } };
    if (s.cash < COFFEE_PRICE) return { ok: false, reason: NO_CASH };
    if (n.energy > 95) return { ok: false, reason: { es: 'No necesitas café.', en: "You don't need coffee." } };
    s.cash -= COFFEE_PRICE;
    s.week.expenses += COFFEE_PRICE;
    s.coffeeToday++;
    n.energy = clampNeed(n.energy + (s.coffeeToday === 3 ? 12 : 25));
    n.hunger = clampNeed(n.hunger - 2);
    return ok;
  }
  if (kind === 'eat') {
    const price = mealPrice(s);
    if (s.cash >= price) {
      s.cash -= price;
      s.week.expenses += price;
      s.fridge = Math.min(FRIDGE_MAX, s.fridge + 1);
      leftovers = false;
    } else if (s.fridge > 0) {
      s.fridge--;
      leftovers = true;
      addNews(s, 'life', 'bad', { es: `Sin dinero: comiste sobras del refri (llenan muy poco). Quedan ${s.fridge}.`, en: `No money: you ate fridge leftovers (they barely fill). ${s.fridge} left.` });
    } else {
      s.debt += price;
      leftovers = false;
      addNews(s, 'life', 'bad', { es: `Tus papás te prestaron $${price} para comer. Se suma a tu deuda.`, en: `Your parents lent you $${price} for food. It adds to your debt.` });
      learn(s, 'debt');
    }
    s.stats.meals++;
    s.today.meals++;
  }
  if (kind === 'sleep') s.stats.sleeps++;
  if (kind === 'pc') s.stats.pcUses++;
  const d = activityDef(s, kind);
  s.activity = { kind, ticksLeft: d.ticks, total: d.ticks };
  return ok;
}

let leftovers = false;

export function homeOf(s: GameState) {
  return HOME_BY_ID[s.expenses.housing] ?? HOME_BY_ID.parents;
}

export function homeHas(s: GameState, place: string): boolean {
  return (homeOf(s).places as string[]).includes(place);
}

/** Precio de compra de una vivienda donde vives (continente e inflación). */
export function homePrice(s: GameState, id: string): number {
  const opt = EXPENSES.housing.options.find((o) => o.id === id);
  return opt?.price ? optCost(s, opt.price) : 0;
}

/** Lo que te darían si vendes tu vivienda actual (70% del precio). */
export function homeValue(s: GameState): number {
  return Math.round(homePrice(s, s.expenses.housing) * 0.7);
}

/** Mudarse: compras la nueva vivienda (pago único) y vendes la anterior al 70%. */
export function moveHome(s: GameState, id: string): Result {
  const opt = EXPENSES.housing.options.find((o) => o.id === id);
  if (!opt || !HOME_BY_ID[id]) return { ok: false, reason: { es: 'Opción inválida.', en: 'Invalid option.' } };
  if (s.expenses.housing === id) return ok;
  if (s.activity && s.activity.kind !== 'pc') return { ok: false, reason: { es: 'Ya estás haciendo algo.', en: 'You are busy.' } };
  const price = homePrice(s, id);
  const sale = homeValue(s);
  const pay = price - sale;
  if (s.cash < pay) return { ok: false, reason: { es: `Te faltan $${Math.ceil(pay - s.cash)} para comprar ${opt.name.es}.`, en: `You need $${Math.ceil(pay - s.cash)} more to buy ${opt.name.en}.` } };
  const up = price > homePrice(s, s.expenses.housing);
  s.cash -= pay;
  s.expenses.housing = id;
  if (up) addXp(s, 80);
  s.activity = null;
  addNews(s, 'life', 'good', { es: `¡Te mudaste! Nuevo hogar: ${opt.name.es}`, en: `You moved! New home: ${opt.name.en}` });
  notify(s, { kind: 'good', title: { es: up ? '¡Casa nueva!' : 'Te mudaste', en: up ? 'New home!' : 'You moved' }, text: {
    es: `Ahora vives en: ${opt.name.es}. ${price ? `Pagaste $${price}` : 'No pagas nada'}${sale ? ` y vendiste tu casa anterior por $${sale}` : ''}. Es tuya: no pagas alquiler y cuenta en tu patrimonio. Te trajiste tus muebles.`,
    en: `You now live in: ${opt.name.en}. ${price ? `You paid $${price}` : 'It costs nothing'}${sale ? ` and sold your old home for $${sale}` : ''}. It's yours: no rent, and it counts in your net worth. You brought your furniture.`,
  } });
  return ok;
}

export function isNight(s: GameState): boolean {
  const m = clockMinutes(s);
  return m >= SLEEP_FROM || m < SLEEP_UNTIL;
}

export function mealPrice(s: GameState): number {
  return Math.max(1, Math.round((MEAL_PRICE[s.expenses.food] ?? 4) * priceMult(s)));
}

export function stopActivity(s: GameState) {
  if (s.activity?.kind === 'pc') s.activity = null;
  else if (s.activity && s.activity.kind !== 'work') s.activity = null;
}

function lifeTick(s: GameState) {
  const n = s.needs;
  const a = s.activity?.kind;
  const decoFun = 1 + s.deco.length * DECO_FUN_BONUS;
  // Lo que baja solo con el tiempo.
  const wear = outfitEffect(s.avatar.outfit);
  n.hunger -= 0.22;
  n.energy -= a === 'sleep' || a === 'nap' ? 0 : 0.2 * (1 - wear.energy);
  n.fun -= 0.15 * (1 - wear.fun);
  switch (a) {
    case 'sleep':
    case 'nap':
      n.energy += 1.6 * power(s, 'bed');
      n.hunger += 0.15; // durmiendo da menos hambre
      break;
    case 'eat': {
      const food = s.expenses.food === 'restaurants' ? 1.4 : s.expenses.food === 'healthy' ? 1.2 : 1;
      n.hunger += 18 * power(s, 'kitchen') * food * (leftovers ? 0.25 : 1);
      if (s.furniture.kitchen >= 2) n.fun += 1;
      break;
    }
    case 'tv':
      n.fun += 5.5 * power(s, 'sofa') * decoFun;
      break;
    case 'game':
      n.fun += 7 * decoFun;
      n.energy -= 0.1;
      break;
    case 'pet':
      n.fun += 4.5;
      n.health += 0.25;
      break;
    case 'shower':
      n.fun += 3.5;
      n.health += 0.2;
      break;
    case 'relax':
      n.fun += 3 * decoFun;
      n.energy += 0.5;
      break;
    case 'gym':
      n.health += 1.3;
      n.energy -= 0.7;
      n.fun += 0.8;
      n.hunger -= 0.3;
      break;
    case 'hospital':
      n.hunger = Math.max(n.hunger, 55);
      n.energy += 0.6;
      n.fun += 0.05;
      n.health += 0.4;
      break;
    case 'work':
      n.energy -= 0.3;
      n.fun -= 0.12;
      break;
    case 'study':
      n.energy -= 0.15;
      n.fun -= 0.15;
      if (s.studying) {
        s.studying.progress += (studySpeed(s) * MINUTES_PER_TICK) / 60;
        s.today.study += MINUTES_PER_TICK / 60;
        addXp(s, 1);
        if (s.studying.progress >= courseHours(s.studying.id)) finishCourse(s);
      }
      break;
    case 'pc':
      if (s.furniture.desk >= 3) n.fun += 0.5 * decoFun;
      break;
  }
  if (s.visitor) {
    if (s.day >= s.visitor.until) s.visitor = null;
    else n.fun += 0.6;
  }
  // Salud: baja si descuidas tus necesidades; sube despacio si estás bien.
  if (a !== 'hospital') {
    if (n.hunger < 15) n.health -= 0.45;
    if (n.energy < 10) n.health -= 0.3;
    if (n.fun < 10) n.health -= 0.15;
    if (n.hunger >= 50 && n.energy >= 40 && n.fun >= 30) n.health += s.expenses.food === 'basic' ? 0.06 : 0.12;
  }
  n.hunger = clampNeed(n.hunger);
  n.energy = clampNeed(n.energy);
  n.fun = clampNeed(n.fun);
  n.health = clampNeed(n.health ?? 100);
  if (n.health <= 0 && a !== 'hospital') goHospital(s);

  if (s.activity && s.activity.kind !== 'pc') {
    s.activity.ticksLeft--;
    const full = (a === 'eat' && n.hunger >= 100) || ((a === 'sleep' || a === 'nap') && n.energy >= 100 && clockMinutes(s) >= DAY_START_MIN && clockMinutes(s) < 12 * 60) || ((a === 'tv' || a === 'game' || a === 'pet') && n.fun >= 100);
    if (s.activity.ticksLeft <= 0 || full || (a === 'study' && !s.studying)) {
      if (a === 'work') finishShift(s);
      if (a === 'out') finishOuting(s);
      if (a === 'hospital') leaveHospital(s);
      s.activity = null;
    }
  }
  // Si la energía llega a 0, el personaje se queda dormido donde esté.
  if (n.energy <= 0 && a !== 'sleep' && a !== 'nap' && a !== 'work' && a !== 'hospital' && a !== 'out' && s.activity?.kind !== 'hospital') {
    s.activity = null;
    const d = activityDef(s, 'nap');
    s.activity = { kind: 'nap', ticksLeft: d.ticks * 2, total: d.ticks * 2 };
    addNews(s, 'life', 'bad', { es: 'Te quedaste dormido de cansancio.', en: 'You passed out from exhaustion.' });
  }
}

function finishShift(s: GameState) {
  const pay = Math.round(shiftPay(s) * s.workMult);
  s.cash += pay;
  s.week.salary += pay;
  s.jobDays++;
  s.shifts++;
  s.today.bestMult = Math.max(s.today.bestMult, s.workMult);
  s.stats.bestMult = Math.max(s.stats.bestMult, s.workMult);
  addXp(s, 15 * s.workMult);
  const promo = addCareer(s, s.workMult);
  if (promo != null) {
    s.promo = promo;
    addXp(s, 50);
    addNews(s, 'life', 'good', { es: `¡Ascenso! Ahora eres ${RANKS[promo].es} de ${JOB_BY_ID[s.jobId].name.es}`, en: `Promotion! You are now ${RANKS[promo].en} ${JOB_BY_ID[s.jobId].name.en}` });
  }
  s.workMult = 1;
  if (weekday(s) === 4 && s.lastPayWeek !== weekNo(Math.floor(s.day))) { s.activity = null; endOfWeek(s); }
  addNews(s, 'life', 'good', { es: `Terminaste tu turno: cobraste +$${pay}`, en: `Shift done: you got +$${pay}` });
}

/** Empieza un turno; mult viene del minijuego (0.6 a 1.5) o es 1 si se salta. */
export function startWork(s: GameState, mult: number): Result {
  const r = canStartWork(s);
  if (!r.ok) return r;
  s.workMult = Math.max(0.6, Math.min(1.8, mult));
  return startActivity(s, 'work');
}

export function canStartWork(s: GameState): Result {
  if (s.activity && s.activity.kind !== 'pc') return { ok: false, reason: { es: 'Ya estás haciendo algo.', en: 'You are busy.' } };
  if (weekday(s) >= 5) return { ok: false, reason: { es: 'Es fin de semana: no se trabaja. Descansa o estudia.', en: "It's the weekend: no work. Rest or study." } };
  const now = clockMinutes(s);
  if (now < 6 * 60 || now > 16 * 60) return { ok: false, reason: { es: 'Solo puedes empezar a trabajar entre 6:00 y 16:00.', en: 'You can only start work between 6:00 and 16:00.' } };
  if (s.needs.energy < 20) return { ok: false, reason: { es: 'Estás muy cansado para trabajar. Duerme o toma un café.', en: 'Too tired to work. Sleep or have a coffee.' } };
  if (s.needs.hunger < 10) return { ok: false, reason: { es: 'Tienes demasiada hambre para trabajar.', en: 'Too hungry to work.' } };
  if (s.shiftDay === Math.floor(s.day)) return { ok: false, reason: { es: 'Ya trabajaste hoy. Vuelve mañana.', en: 'You already worked today. Come back tomorrow.' } };
  return ok;
}

// ---------- Celular: mensajes y ofertas ----------

export function sendMsg(s: GameState, from: PhoneFrom, text: T, offer?: PhoneOffer) {
  s.phone.unshift({ id: s.nextMsgId++, from, text, day: Math.floor(s.day), read: false, offer });
  if (s.phone.length > 40) s.phone.length = 40;
}

export function unreadMsgs(s: GameState): number {
  return s.phone.filter((m) => !m.read).length;
}

function dailyPhone(s: GameState, day: number) {
  if (day < 1) return;
  const wd = weekdayOf(day);
  const gens: (() => void)[] = [];
  gens.push(() => sendMsg(s, 'mom', pick(s, [
    { es: '¿Estás comiendo bien? Cuídate mucho 💛', en: 'Are you eating well? Take care 💛' },
    { es: '¿Cuándo vienes a visitarnos? Te extrañamos 🥘', en: 'When are you visiting? We miss you 🥘' },
    { es: 'No te olvides de dormir temprano, ¿eh? 😴', en: "Don't forget to sleep early, okay? 😴" },
  ])));
  if (day - s.lastMomGift >= 14) gens.push(() => {
    s.lastMomGift = day;
    s.cash += 20;
    sendMsg(s, 'mom', { es: 'Te mandé $20 para tu comida. ¡No lo gastes en tonterías! 💵 (+$20)', en: "I sent you $20 for food. Don't waste it! 💵 (+$20)" });
  });
  if (wd === 3 || wd === 4) gens.push(() => sendMsg(s, 'friend', pick(s, [
    { es: '¿Salimos este finde? Fútbol o cine, tú dices ⚽🎬', en: 'Going out this weekend? Football or movies, your call ⚽🎬' },
    { es: 'Habrá feria de emprendedores el sábado, ¡vamos! Puedes hacer contactos 🤝', en: "There's an entrepreneurs fair on Saturday, let's go! Good for contacts 🤝" },
  ])));
  const rumorable = STOCKS.filter((x) => groupOpen(s, groupOf(x)));
  if (s.courses.includes('finance') && rumorable.length) gens.push(() => {
    const d = pick(s, rumorable);
    const truth = rand(s) < rumorTruthChance(s);
    if (truth) pushImpact(s, d.id, 0.12, TICKS_PER_DAY * 2);
    sendMsg(s, 'friend', { es: `Oye, dicen que ${d.name.es} va a subir fuerte estos días 👀 No sé si es verdad…`, en: `Hey, they say ${d.name.en} will rise a lot these days 👀 Not sure if it's true…` });
  });
  if (wd < 5 && s.shifts >= 3) gens.push(() => sendMsg(s, 'boss',
    { es: '¿Puedes cubrir un turno extra hoy? Son 4 horas y te pago $40 al toque.', en: 'Can you cover an extra shift today? 4 hours, $40 cash.' },
    { kind: 'gig', arg: 'gig_extra', amount: 40, until: day }));
  const slots = FURNITURE_SLOTS.filter((sl) => FURNITURE[sl].levels[s.furniture[sl] + 1]);
  if (slots.length) gens.push(() => {
    const sl = pick(s, slots);
    const lvl = FURNITURE[sl].levels[s.furniture[sl] + 1];
    const price = Math.round(lvl.price * 0.7);
    sendMsg(s, 'shop', { es: `¡Oferta! ${lvl.name.es} con 30% de descuento: $${price} (antes $${lvl.price}). Solo por 2 días.`, en: `Sale! ${lvl.name.en} 30% off: $${price} (was $${lvl.price}). 2 days only.` },
      { kind: 'furn', arg: sl, amount: price, until: day + 1 });
  });
  const better = JOBS.find((j) => !j.soon && !jobAvailable(s, j.id) && j.pay > JOB_BY_ID[s.jobId].pay && (!j.needItem || s.owned.includes(j.needItem)) && (!j.needTransport || s.expenses.transport !== 'foot'));
  if (better && s.contacts >= 4) gens.push(() => sendMsg(s, 'friend',
    { es: `¡Te recomendé para ${better.name.es}! Pagan $${better.pay} por semana y no te piden el curso. ¿Te animas?`, en: `I recommended you for ${better.name.en}! It pays $${better.pay} a week, no course needed. Interested?` },
    { kind: 'job', arg: better.id, amount: better.pay, until: day + 2 }));
  const recent = new Set(s.phone.slice(0, 25).map((x) => x.chat).filter(Boolean));
  const chats = CHATS.filter((c) => !recent.has(c.id) && (!c.when || c.when(s)));
  if (chats.length && rand(s) < 0.45) {
    const c = pick(s, chats);
    sendMsg(s, c.from, c.text);
    s.phone[0].chat = c.id;
    return;
  }
  if (rand(s) < 0.55) pick(s, gens)();
}

export function acceptOffer(s: GameState, msgId: number): Result {
  const m = s.phone.find((x) => x.id === msgId);
  const o = m?.offer;
  if (!m || !o || o.done) return ok;
  if (Math.floor(s.day) > o.until) return { ok: false, reason: { es: 'La oferta ya venció.', en: 'The offer expired.' } };
  if (o.kind === 'furn') {
    const sl = o.arg as FurnitureSlot;
    if (!FURNITURE[sl].levels[s.furniture[sl] + 1]) return { ok: false, reason: { es: 'Ya tienes ese mueble.', en: 'You already have it.' } };
    if (s.cash < o.amount) return { ok: false, reason: NO_CASH };
    s.cash -= o.amount;
    s.furniture[sl]++;
  } else if (o.kind === 'gig') {
    if (s.activity && s.activity.kind !== 'pc') return { ok: false, reason: { es: 'Ya estás haciendo algo.', en: 'You are busy.' } };
    if (isNight(s)) return { ok: false, reason: { es: 'Ya es muy tarde para eso.', en: "It's too late for that." } };
    if (s.needs.energy < 25) return { ok: false, reason: { es: 'Estás muy cansado.', en: 'Too tired.' } };
    s.activity = null;
    s.outing = o.arg;
    const d = activityDef(s, 'out');
    s.activity = { kind: 'out', ticksLeft: d.ticks, total: d.ticks };
  } else if (o.kind === 'job') {
    if (!s.referrals.includes(o.arg)) s.referrals.push(o.arg);
    const r = setJob(s, o.arg);
    if (!r.ok) return r;
    addNews(s, 'life', 'good', { es: `¡Nuevo trabajo gracias a tus contactos: ${JOB_BY_ID[o.arg].name.es}!`, en: `New job thanks to your contacts: ${JOB_BY_ID[o.arg].name.en}!` });
  }
  o.done = true;
  return ok;
}

// ---------- Salud, hospital y bancarrota ----------

function goHospital(s: GameState) {
  const base = Math.round(HOSPITAL_BILL * regionOf(s.region).health);
  const bill = s.expenses.insurance === 'basic' ? Math.round(base * 0.2) : base;
  s.cash -= bill;
  s.week.surprise += bill;
  settleCash(s);
  s.autopilot = false;
  s.outing = null;
  s.stats.hospital++;
  const d = activityDef(s, 'hospital');
  s.activity = { kind: 'hospital', ticksLeft: d.ticks, total: d.ticks };
  notify(s, { kind: 'bad', title: { es: '¡Terminaste en el hospital!', en: 'You ended up in hospital!' }, text: {
    es: `Descuidaste tu salud (hambre, sueño o ánimo muy bajos). Pierdes 2 días y la cuenta es de $${bill}${s.expenses.insurance === 'basic' ? ' (tu seguro pagó el resto)' : ''}. Si no tienes efectivo, se vuelve deuda.`,
    en: `You neglected your health (very low hunger, sleep or mood). You lose 2 days and the bill is $${bill}${s.expenses.insurance === 'basic' ? ' (insurance paid the rest)' : ''}. If you lack cash, it becomes debt.`,
  } });
}

function leaveHospital(s: GameState) {
  const n = s.needs;
  n.health = Math.max(n.health, 60);
  n.hunger = Math.max(n.hunger, 60);
  n.energy = Math.max(n.energy, 70);
  addNews(s, 'life', 'neutral', { es: 'Saliste del hospital. Cuida tu salud.', en: 'You left the hospital. Take care of your health.' });
}

function goBankrupt(s: GameState) {
  s.gameOver = true;
  s.autopilot = false;
  s.activity = null;
}

// ---------- Piloto automático ----------

/** mode: 'day' = hasta mañana a las 7:00; 'week' = hasta el sábado a las 7:00. */
export function setAutopilot(s: GameState, on: boolean, mode: 'day' | 'week' = 'day'): Result {
  if (on && (s.event || s.crisis)) return { ok: false, reason: { es: 'Primero decide qué hacer.', en: 'Decide what to do first.' } };
  s.autopilot = on;
  const today = Math.floor(s.day);
  let until = today + 1;
  if (mode === 'week') while (weekdayOf(until) !== 5) until++;
  s.autoUntil = until;
  if (on && s.activity?.kind === 'pc') s.activity = null;
  return ok;
}

/** Decide qué hacer cuando el piloto automático está prendido y no hay nada en curso. */
export function autoStep(s: GameState): ActivityKind | null {
  if (s.activity?.kind === 'pc') s.activity = null;
  const n = s.needs;
  const now = clockMinutes(s);
  const tryDo = (k: ActivityKind) => (startActivity(s, k).ok ? k : null);
  if (isNight(s)) return n.energy <= 90 ? tryDo('sleep') : null;
  if (n.hunger < 60) { const r = tryDo('eat'); if (r) return r; }
  if (n.energy < 25 && s.coffeeToday < COFFEE_PER_DAY && s.cash >= COFFEE_PRICE) { const r = tryDo('coffee'); if (r) return r; }
  if (now >= DAY_START_MIN && canStartWork(s).ok) {
    // Sin minijuego se cobra menos: 80% del turno.
    if (startWork(s, 0.8).ok) return 'work';
  }
  if (s.studying && n.energy > 30) { const r = tryDo('study'); if (r) return r; }
  if (n.fun < 50) { const r = tryDo('tv'); if (r) return r; }
  return null;
}

// ---------- Misiones del día ----------

function checkMission(s: GameState, night: boolean) {
  const m = s.mission;
  if (!m || m.done) return;
  const def = MISSION_BY_ID[m.id];
  if (!def || !!def.atNight !== night || !def.check(s)) return;
  m.done = true;
  s.stats.missions++;
  s.cash += def.reward;
  s.cases.normal++;
  addXp(s, 30);
  if (def.contacts) s.contacts += def.contacts;
  addNews(s, 'life', 'good', {
    es: `Misión cumplida: ${def.text.es} (+$${def.reward}${def.contacts ? `, +${def.contacts} contacto` : ''})`,
    en: `Mission done: ${def.text.en} (+$${def.reward}${def.contacts ? `, +${def.contacts} contact` : ''})`,
  });
}

// ---------- Fin de semana: salidas y cachuelos ----------

export function canGoOut(s: GameState, id: string): Result {
  const o = OUTING_BY_ID[id];
  if (!o) return { ok: false, reason: { es: 'Opción inválida.', en: 'Invalid option.' } };
  if (s.activity && s.activity.kind !== 'pc') return { ok: false, reason: { es: 'Ya estás haciendo algo.', en: 'You are busy.' } };
  if (!isWeekend(Math.floor(s.day))) return { ok: false, reason: { es: 'Las salidas y cachuelos son el fin de semana.', en: 'Outings and side gigs are on weekends.' } };
  const now = clockMinutes(s);
  if (o.night && (now < 18 * 60 || now > 23 * 60)) return { ok: false, reason: { es: 'Es una salida de noche: de 18:00 a 23:00.', en: 'Night outing: 18:00 to 23:00.' } };
  if (!o.night && (now < 8 * 60 || now > 18 * 60)) return { ok: false, reason: { es: 'Es una salida de día: de 8:00 a 18:00.', en: 'Day outing: 8:00 to 18:00.' } };
  if (s.today.outings + s.today.gigs >= OUTINGS_PER_DAY) return { ok: false, reason: { es: 'Ya saliste 2 veces hoy. Descansa.', en: 'You went out twice today. Rest.' } };
  if (o.energy && s.needs.energy + o.energy < 5) return { ok: false, reason: { es: 'Estás muy cansado para eso.', en: 'Too tired for that.' } };
  if (s.cash < o.cost) return { ok: false, reason: NO_CASH };
  return ok;
}

export function goOut(s: GameState, id: string): Result {
  const r = canGoOut(s, id);
  if (!r.ok) return r;
  const o = OUTING_BY_ID[id];
  s.activity = null;
  s.cash -= o.cost;
  s.week.expenses += o.cost;
  s.outing = id;
  const d = activityDef(s, 'out');
  s.activity = { kind: 'out', ticksLeft: d.ticks, total: d.ticks };
  return ok;
}

function finishOuting(s: GameState) {
  const o = OUTING_BY_ID[s.outing ?? ''];
  s.outing = null;
  if (!o) return;
  const n = s.needs;
  if (o.fun) n.fun = clampNeed(n.fun + o.fun);
  if (o.energy) n.energy = clampNeed(n.energy + o.energy);
  const social = o.gig ? 0 : outfitEffect(s.avatar.outfit).social;
  if (o.contacts || social) s.contacts += (o.contacts ?? 0) + social;
  if (o.wellbeing) s.wellbeing = clamp(s.wellbeing + o.wellbeing, 0, 100);
  if (o.pay) { s.cash += o.pay; s.week.salary += o.pay; }
  addXp(s, o.gig ? 10 : 15);
  if (o.gig) { s.today.gigs++; s.stats.gigs++; } else { s.today.outings++; s.stats.outings++; }
  if (o.id === 'park') s.today.park++;
  const bits: string[] = [];
  if (o.pay) bits.push(`+$${o.pay}`);
  const gotC = (o.contacts ?? 0) + social;
  if (gotC) bits.push(`+${gotC} ${gotC === 1 ? 'contacto' : 'contactos'}`);
  if (o.fun && o.fun > 0) bits.push('+ánimo');
  if (o.wellbeing && o.wellbeing > 0) bits.push('+bienestar');
  const bitsEn = bits.map((b) => b.replace('contactos', 'contacts').replace('contacto', 'contact').replace('ánimo', 'mood').replace('bienestar', 'wellbeing'));
  addNews(s, 'life', 'good', { es: `${o.name.es}: ${bits.join(', ') || 'listo'}`, en: `${o.name.en}: ${bitsEn.join(', ') || 'done'}` });
  // Cada salida trae una pequeña historia.
  const st = o.gig ? null : pickStory(o.id, rand(s));
  if (st) {
    if (st.cash) s.cash = Math.max(0, s.cash + st.cash);
    if (st.contacts) s.contacts += st.contacts;
    if (st.fun) n.fun = clampNeed(n.fun + st.fun);
    const extra: string[] = [];
    if (st.cash && st.cash > 0) extra.push(`+$${st.cash}`);
    if (st.contacts) extra.push(`+${st.contacts} 🤝`);
    if (st.fun) extra.push('+😊');
    notify(s, { kind: 'good', title: o.name, text: { es: `${st.text.es} ${extra.join(' ')}`.trim(), en: `${st.text.en} ${extra.join(' ')}`.trim() } });
  }
}

// ---------- Noticias grandes del mercado ----------

function startCrisis(s: GameState, id: string) {
  const st = s.stocks[id];
  const up = rand(s) < 0.4;
  const pct = up ? 0.15 : 0.18;
  st.price = Math.max(0.01, st.price * (up ? 1 + pct : 1 - pct));
  st.intraday = [st.price];
  // Lo que pasará después ya está decidido: el jugador no lo sabe.
  const good = rand(s) < (up ? 0.5 : 0.55);
  pushImpact(s, id, up ? (good ? 0.1 : -0.17) : (good ? 0.2 : -0.12), TICKS_PER_DAY * 3);
  s.crisis = { id, up, pct, good };
  s.autopilot = false;
}

export function crisisText(s: GameState): { title: T; text: T } | null {
  const c = s.crisis;
  if (!c) return null;
  const d = STOCK_BY_ID[c.id];
  const p = Math.round(c.pct * 100);
  return c.up
    ? { title: { es: `¡${d.name.es} se dispara!`, en: `${d.name.en} soars!` }, text: { es: `Hay rumores de que una empresa gigante quiere comprar ${d.name.es}. Su precio subió ${p}% hoy. Tienes acciones. ¿Qué haces?`, en: `Rumors say a giant company wants to buy ${d.name.en}. Its price rose ${p}% today. You own shares. What do you do?` } }
    : { title: { es: `¡Escándalo en ${d.name.es}!`, en: `Scandal at ${d.name.en}!` }, text: { es: `Salió una noticia fea sobre ${d.name.es} y su precio cayó ${p}% hoy. Tienes acciones. ¿Qué haces?`, en: `Bad news came out about ${d.name.en} and its price fell ${p}% today. You own shares. What do you do?` } };
}

/** 0 = vender todo, 1 = aguantar, 2 = comprar más. */
export function resolveCrisis(s: GameState, choice: number): Result {
  const c = s.crisis;
  if (!c) return ok;
  const h = s.holdings[c.id];
  if (choice === 0 && h) sell(s, c.id, h.shares);
  if (choice === 2) {
    const r = buy(s, c.id, Math.min(maxBuy(s, c.id), h?.shares ?? 1));
    if (!r.ok) return r;
  }
  s.crisis = null;
  notify(s, { kind: 'learn', title: { es: 'Decisión tomada', en: 'Decision made' }, text: {
    es: `Mira el gráfico estos días para saber si acertaste. Pista: en la vida real nadie sabe qué pasará; por eso conviene no poner todo en una sola acción.`,
    en: `Watch the chart over the next days to see if you were right. Tip: in real life nobody knows what will happen; that's why you shouldn't put everything in one stock.`,
  } });
  return ok;
}

export function resolveEvent(s: GameState, idx: number): Result {
  const e = s.event ? EVENT_BY_ID[s.event] : null;
  const o = e?.options[idx];
  if (!e || !o) return ok;
  if (o.cost && s.cash < o.cost) return { ok: false, reason: NO_CASH };
  const text = o.run(s, rand(s));
  s.event = null;
  notify(s, { kind: 'info', title: e.title, text });
  return ok;
}

function finishCourse(s: GameState) {
  if (!s.studying) return;
  const c = COURSE_BY_ID[s.studying.id];
  s.courses.push(c.id);
  s.studying = null;
  addNews(s, 'life', 'good', { es: `Terminaste el curso: ${c.name.es}`, en: `You finished: ${c.name.en}` });
  addXp(s, 60);
  notify(s, { kind: 'good', text: { es: `¡Terminaste ${c.name.es}! ${c.desc.es}`, en: `You finished ${c.name.en}! ${c.desc.en}` } });
  if (c.id === 'finance') learn(s, 'stock');
}

export function buyFurniture(s: GameState, slot: FurnitureSlot): Result {
  const next = FURNITURE[slot].levels[s.furniture[slot] + 1];
  if (!next) return { ok: false, reason: { es: 'Ya tienes el mejor.', en: 'You already have the best.' } };
  if (s.cash < next.price) return { ok: false, reason: NO_CASH };
  s.cash -= next.price;
  s.furniture[slot]++;
  addXp(s, 20);
  return ok;
}

export function buyCloth(s: GameState, id: string): Result {
  const c = CLOTH_BY_ID[id];
  if (!c) return { ok: false, reason: { es: 'No existe.', en: 'Not found.' } };
  if (s.wardrobe.includes(id)) return wearCloth(s, id);
  if (s.cash < c.price) return { ok: false, reason: NO_CASH };
  s.cash -= c.price;
  s.wardrobe.push(id);
  addXp(s, 6);
  return wearCloth(s, id);
}

export function wearCloth(s: GameState, id: string): Result {
  const c = CLOTH_BY_ID[id];
  if (!c || !s.wardrobe.includes(id)) return { ok: false, reason: { es: 'No la tienes.', en: "You don't own it." } };
  s.avatar.outfit[c.slot] = id;
  return ok;
}

export function buyDeco(s: GameState, id: string): Result {
  const d = DECO.find((x) => x.id === id);
  if (!d || s.deco.includes(id)) return { ok: false, reason: { es: 'Ya la tienes.', en: 'Already owned.' } };
  if (s.cash < d.price) return { ok: false, reason: NO_CASH };
  s.cash -= d.price;
  s.deco.push(id);
  addXp(s, 12);
  return ok;
}

/**
 * Completa una partida guardada con una versión anterior del juego:
 * agrega lo que le falte (inversiones nuevas, tutorial, estadísticas...).
 */
export function migrate(saved: GameState): GameState {
  const fresh = newGame(saved.rng ?? 1, saved.settings?.lang ?? 'es');
  const s = { ...fresh, ...saved } as GameState;
  s.settings = { ...fresh.settings, ...(saved.settings ?? {}) };
  s.needs = { ...fresh.needs, ...(saved.needs ?? {}) };
  s.furniture = { ...fresh.furniture, ...(saved.furniture ?? {}) };
  s.avatar = { ...fresh.avatar, ...(saved.avatar ?? {}) };
  s.avatar.outfit = { ...fresh.avatar.outfit, ...(saved.avatar?.outfit ?? {}) };
  if (!s.priceIndex) s.priceIndex = 1;
  if (!s.payIndex) s.payIndex = 1;
  if (!Array.isArray(s.wardrobe)) s.wardrobe = [...STARTER_WARDROBE];
  s.stats = { ...fresh.stats, ...(saved.stats ?? {}) };
  s.cases = { ...fresh.cases, ...(saved.cases ?? {}) };
  s.expenses = { ...fresh.expenses, ...(saved.expenses ?? {}) };
  if (!Array.isArray(s.unlocked)) s.unlocked = [];
  if (!Array.isArray(s.deco)) s.deco = [];
  if (!Array.isArray(s.inbox)) s.inbox = [];
  if (!s.interviewBlock) s.interviewBlock = {};
  // Quien ya jugaba no necesita el tutorial desde cero.
  // Partidas de antes de los capítulos: avanzar sin premios hasta donde ya llegaron.
  if (saved.chapter === undefined) {
    const w = netWorth(s);
    while (s.chapter < CHAPTERS.length - 1 && CHAPTERS[s.chapter].goals.every((g) => goalDone(g, s, w))) s.chapter++;
  }
  if (saved.tutorial === undefined) s.tutorial = saved.shifts > 0 ? -1 : 0;
  for (const d of STOCKS) if (!s.stocks[d.id]) s.stocks[d.id] = fresh.stocks[d.id];
  for (const id of Object.keys(s.holdings)) if (!STOCK_BY_ID[id]) delete s.holdings[id];
  if (s.studying && !COURSE_BY_ID[s.studying.id]) s.studying = null;
  return s;
}
