import { describe, expect, it } from 'vitest';
import {
  TICKS_PER_DAY, buy, deposit, netWorth, newGame, sell, setExpense, setJob, startCourse, tick,
} from '../src/game/engine';

const days = (s: ReturnType<typeof newGame>, n: number) => {
  for (let i = 0; i < n * TICKS_PER_DAY; i++) tick(s);
};

describe('motor de Bull Run', () => {
  it('empieza con $0 y trabajo de repartidor', () => {
    const s = newGame(1);
    expect(s.cash).toBe(0);
    expect(s.jobId).toBe('courier_foot');
    expect(netWorth(s)).toBe(0);
  });

  it('paga el sueldo y cobra gastos cada 7 días', () => {
    const s = newGame(2);
    s.expenses.leisure = 'gym'; // evita enfermedades por bajo bienestar
    days(s, 7);
    expect(s.lastWeek).not.toBeNull();
    expect(s.lastWeek!.salary).toBeGreaterThan(0);
    expect(s.lastWeek!.expenses).toBe(35 + 15);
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
    days(s, 3);
    expect(s.courses).toContain('finance');
    expect(buy(s, 'cfv', 2).ok).toBe(true);
    expect(s.holdings.cfv.shares).toBe(2);
    expect(sell(s, 'cfv', 2).ok).toBe(true);
    expect(s.holdings.cfv).toBeUndefined();
  });

  it('el ahorro crece y nunca baja', () => {
    const s = newGame(4);
    s.cash = 1000;
    deposit(s, 1000);
    days(s, 90);
    expect(s.savings).toBeGreaterThan(1000);
  });

  it('si no alcanza para los gastos, usa deuda', () => {
    const s = newGame(5);
    s.expenses.housing = 'house';
    days(s, 7);
    expect(s.debt).toBeGreaterThan(0);
    expect(s.cash).toBe(0);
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
    for (const st of Object.values(s.stocks)) {
      expect(st.price).toBeGreaterThan(0.4);
      expect(st.price).toBeLessThan(2000);
    }
  });
});
