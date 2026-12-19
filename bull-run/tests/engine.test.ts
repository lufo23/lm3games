import { describe, expect, it } from 'vitest';
import { STOCK_BY_ID } from '../src/game/data';
import {
  TICKS_PER_DAY, buy, buyFurniture, clockMinutes, deposit, migrate, netWorth, newGame, sell, setExpense, setJob,
  startActivity, startCourse, tick, startWork, canStartWork, weekday, resolveEvent, jobAvailable, setAutopilot, goOut, resolveCrisis,
} from '../src/game/engine';

/** Pasa días con el personaje bien cuidado (para probar la economía, no la salud). */
const days = (s: ReturnType<typeof newGame>, n: number) => {
  for (let i = 0; i < n * TICKS_PER_DAY; i++) {
    if (i % 12 === 0) Object.assign(s.needs, { hunger: 80, energy: 80, fun: 80, health: 100 });
    tick(s);
  }
};

describe('motor de Bull Run', () => {
  it('empieza con $0 y trabajo de repartidor', () => {
    const s = newGame(1);
    expect(s.cash).toBe(0);
    expect(s.jobId).toBe('courier_foot');
    expect(netWorth(s)).toBe(0);
  });

  it('cobra gastos cada 7 días', () => {
    const s = newGame(2);
    s.expenses.leisure = 'gym';
    days(s, 7);
    expect(s.lastWeek).not.toBeNull();
    // 15 del gimnasio + 6 del plan de celular (cuentas fijas en casa de tus papás).
    expect(s.lastWeek!.expenses).toBe(15 + 6);
  });

  it('trabajar un turno se cobra el viernes y cansa', () => {
    const s = newGame(8);
    expect(clockMinutes(s)).toBe(7 * 60);
    expect(weekday(s)).toBe(2); // miércoles
    expect(startActivity(s, 'work').ok).toBe(true);
    const e0 = s.needs.energy;
    while (s.activity) tick(s);
    expect(s.cash).toBe(24); // se cobra al terminar el turno
    expect(s.needs.energy).toBeLessThan(e0);
    expect(canStartWork(s).ok).toBe(false); // un turno por día

  });

  it('el minijuego cambia el pago y no se trabaja el fin de semana', () => {
    const s = newGame(14);
    expect(startWork(s, 1.5).ok).toBe(true);
    while (s.activity) tick(s);
    expect(s.cash).toBe(36 + 15); // + misión del día
    while (weekday(s) !== 5 || clockMinutes(s) !== 8 * 60) tick(s);
    s.needs.energy = 100; s.needs.hunger = 100;
    expect(canStartWork(s).ok).toBe(false);
  });

  it('el café da energía, cuesta $3 y máximo 3 al día', () => {
    const s = newGame(12);
    s.needs.energy = 40;
    expect(startActivity(s, 'sleep').ok).toBe(false);
    expect(startActivity(s, 'nap').ok).toBe(false);
    expect(startActivity(s, 'coffee').ok).toBe(false); // sin dinero
    s.cash = 20;
    expect(startActivity(s, 'coffee').ok).toBe(true);
    expect(s.cash).toBe(17);
    expect(s.needs.energy).toBe(65);
    s.needs.energy = 10;
    startActivity(s, 'coffee');
    startActivity(s, 'coffee');
    expect(startActivity(s, 'coffee').ok).toBe(false);
  });

  it('el piloto automático vive la semana solo y se detiene el día de pago', () => {
    const s = newGame(21);
    s.cash = 30;
    s.event = null;
    expect(setAutopilot(s, true, 'week').ok).toBe(true);
    let guard = 0;
    while (guard++ < 144 * 8) {
      tick(s);
      if (s.event || s.crisis) { s.event = null; s.crisis = null; s.autopilot = true; }
      if (!s.autopilot) break;
    }
    expect(s.autopilot).toBe(false);
    expect(weekday(s)).toBe(5); // sábado en la mañana
    expect(s.shifts).toBe(3); // miércoles, jueves y viernes
    expect(s.lastWeek!.salary).toBe(Math.round(24 * 0.8) * 3);
    expect(s.stats.meals).toBeGreaterThanOrEqual(1);
  });

  it('misión del día da premio', () => {
    const s = newGame(22);
    expect(s.mission!.id).toBe('mini120');
    expect(startWork(s, 1.3).ok).toBe(true);
    while (s.activity) tick(s);
    expect(s.mission!.done).toBe(true);
    expect(s.cash).toBe(31 + 15);
  });

  it('el fin de semana se puede salir y hacer cachuelos', () => {
    const s = newGame(23);
    expect(goOut(s, 'gig_flyers').ok).toBe(false); // miércoles
    while (weekday(s) !== 5 || clockMinutes(s) !== 9 * 60) { s.needs.hunger = 80; s.needs.health = 100; s.needs.energy = 80; tick(s); }
    s.event = null; s.crisis = null; s.activity = null;
    s.needs.energy = 100;
    const c0 = s.cash;
    expect(goOut(s, 'gig_flyers').ok).toBe(true);
    while (s.activity) tick(s);
    expect(s.cash).toBe(c0 + 20);
    s.cash += 12;
    const k0 = s.contacts;
    expect(goOut(s, 'cinema').ok).toBe(true);
    while (s.activity) tick(s);
    expect(s.contacts).toBeGreaterThanOrEqual(k0 + 1); // +1 de la salida (la historia puede dar más)
    expect(goOut(s, 'park').ok).toBe(false); // máximo 2 por día
  });

  it('una noticia grande se resuelve vendiendo', () => {
    const s = newGame(24);
    s.cash = 500;
    s.courses.push('finance');
    buy(s, 'cfv', 5);
    s.crisis = { id: 'cfv', up: false, pct: 0.18, good: true };
    expect(resolveCrisis(s, 0).ok).toBe(true);
    expect(s.holdings.cfv).toBeUndefined();
    expect(s.crisis).toBeNull();
  });

  it('sin dinero: 3 sobras y luego préstamo de los papás', () => {
    const s = newGame(31);
    for (let i = 0; i < 3; i++) {
      s.needs.hunger = 20;
      expect(startActivity(s, 'eat').ok).toBe(true);
      while (s.activity) tick(s);
      expect(s.debt).toBe(0);
    }
    expect(s.fridge).toBe(0);
    expect(s.needs.hunger).toBeLessThan(40); // las sobras llenan muy poco
    s.needs.hunger = 20;
    startActivity(s, 'eat');
    expect(s.debt).toBe(4);
  });

  it('salud en 0 lleva al hospital y deuda alta es bancarrota', () => {
    const s = newGame(32);
    s.needs.health = 0.1;
    s.needs.hunger = 0;
    tick(s);
    expect(s.activity?.kind).toBe('hospital');
    expect(s.debt).toBe(150);
    const d0 = Math.floor(s.day);
    while (s.activity) tick(s);
    expect(Math.floor(s.day) - d0).toBeGreaterThanOrEqual(2);
    expect(s.needs.health).toBeGreaterThanOrEqual(60);
    s.debt = 1200;
    for (let i = 0; i < 6; i++) tick(s);
    expect(s.gameOver).toBe(true);
    const t0 = s.tick;
    tick(s);
    expect(s.tick).toBe(t0);
  });

  it('las decisiones se resuelven y los contactos abren trabajos', () => {
    const s = newGame(15);
    s.event = 'party';
    s.cash = 50;
    const c0 = s.contacts;
    expect(resolveEvent(s, 0).ok).toBe(true);
    expect(s.event).toBeNull();
    expect(s.cash).toBe(30);
    expect(s.contacts).toBe(c0 + 2);
    expect(jobAvailable(s, 'cashier')).toBe(false);
    s.contacts = 6;
    s.owned.push('bike');
    s.expenses.transport = 'bike';
    expect(jobAvailable(s, 'cashier')).toBe(true);
  });

  it('dormir recupera energía y despierta a las 7:00', () => {
    const s = newGame(9);
    while (clockMinutes(s) !== 22 * 60) tick(s);
    s.needs.energy = 20;
    expect(startActivity(s, 'sleep').ok).toBe(true);
    while (s.activity) tick(s);
    expect(s.needs.energy).toBeGreaterThan(80);
    expect(clockMinutes(s)).toBe(7 * 60);
  });

  it('el curso se completa estudiando en el escritorio', () => {
    const s = newGame(10);
    s.cash = 100;
    startCourse(s, 'finance');
    s.inbox = [];
    let guard = 0;
    while (!s.courses.includes('finance') && guard++ < 50) {
      s.needs.energy = 100;
      startActivity(s, 'study');
      while (s.activity) tick(s);
    }
    expect(s.courses).toContain('finance');
  });


  it('comer cuesta dinero; sin dinero se comen sobras', () => {
    const s = newGame(13);
    s.needs.hunger = 30;
    expect(startActivity(s, 'eat').ok).toBe(true);
    while (s.activity) tick(s);
    const broke = s.needs.hunger;
    const t = newGame(13);
    t.needs.hunger = 30;
    t.cash = 10;
    startActivity(t, 'eat');
    expect(t.cash).toBe(6);
    while (t.activity) tick(t);
    expect(t.needs.hunger).toBeGreaterThan(broke);
  });

  it('las inversiones avanzadas se desbloquean con el progreso', () => {
    const s = newGame(14);
    s.courses.push('finance');
    s.cash = 1000;
    expect(buy(s, 'cfv', 1).ok).toBe(true); // acción segura
    expect(buy(s, 'pxp', 1).ok).toBe(false); // de riesgo: falta patrimonio
    s.cash = 20000;
    expect(buy(s, 'pxp', 1).ok).toBe(true);
    expect(buy(s, 'oro', 1).ok).toBe(true);
    expect(buy(s, 'btz', 1).ok).toBe(false); // falta Cripto 101
    s.courses.push('crypto');
    expect(buy(s, 'btz', 1).ok).toBe(true);
  });

  it('comprar una mejor cama cuesta dinero', () => {
    const s = newGame(11);
    expect(buyFurniture(s, 'bed').ok).toBe(false);
    s.cash = 200;
    expect(buyFurniture(s, 'bed').ok).toBe(true);
    expect(s.furniture.bed).toBe(1);
  });

  it('es determinista con la misma semilla', () => {
    const a = newGame(42);
    const b = newGame(42);
    days(a, 30);
    days(b, 30);
    expect(a.stocks.pxp.price).toBe(b.stocks.pxp.price);
    expect(a.cash).toBe(b.cash);
  });

  it('no deja invertir sin el curso de finanzas', () => {
    const s = newGame(3);
    s.cash = 1000;
    expect(buy(s, 'cfv', 1).ok).toBe(false);
    expect(startCourse(s, 'finance').ok).toBe(true);
    s.courses.push('finance');
    expect(buy(s, 'cfv', 2).ok).toBe(true);
    expect(s.holdings.cfv.shares).toBe(2);
    expect(sell(s, 'cfv', 2).ok).toBe(true);
    expect(s.holdings.cfv).toBeUndefined();
  });

  it('el ahorro crece y nunca baja', () => {
    const s = newGame(4);
    s.cash = 2000;
    deposit(s, 1000);
    days(s, 90);
    expect(s.savings).toBeGreaterThan(1000);
  });

  it('si no alcanza para los gastos, usa deuda', () => {
    const s = newGame(5);
    s.expenses.housing = 'house';
    s.expenses.leisure = 'outings';
    days(s, 7);
    expect(s.debt).toBeGreaterThan(0);
    expect(s.cash - s.levelUps.reduce((t, l) => t + l.cash, 0)).toBeLessThan(60); // solo premios de misiones y regalos
  });

  it('la bici se compra y desbloquea un mejor trabajo', () => {
    const s = newGame(6);
    expect(setJob(s, 'courier_bike').ok).toBe(false);
    s.cash = 200;
    expect(setExpense(s, 'transport', 'bike').ok).toBe(true);
    expect(s.cash).toBe(50);
    expect(setJob(s, 'courier_bike').ok).toBe(true);
  });

  it('los precios se mantienen en rangos razonables por un año', () => {
    const s = newGame(7);
    days(s, 360);
    for (const [id, st] of Object.entries(s.stocks)) {
      expect(st.price).toBeGreaterThan(STOCK_BY_ID[id].kind === 'crypto' ? 0.009 : 0.4);
      expect(st.price).toBeLessThan(STOCK_BY_ID[id].basePrice * 20);
    }
  });

  it('carga partidas guardadas de versiones anteriores', () => {
    const old = newGame(15) as unknown as Record<string, unknown>;
    old.shifts = 3;
    delete old.tutorial;
    delete old.stats;
    delete old.unlocked;
    const stocks = old.stocks as Record<string, unknown>;
    delete stocks.oro;
    delete stocks.btz;
    const s = migrate(old as never);
    expect(s.tutorial).toBe(-1);
    expect(s.stats.meals).toBe(0);
    expect(s.stocks.oro.price).toBeGreaterThan(0);
    for (let i = 0; i < TICKS_PER_DAY; i++) tick(s);
  });
});
