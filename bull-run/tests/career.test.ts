import { describe, expect, it } from 'vitest';
import { newGame, setJob, shiftPay, weeklyCosts } from '../src/game/engine';
import { addCareer, applyOrigin, billsTotal, interviewBlocked, interviewDone, needsInterview } from '../src/game/career';
import { activeSets, outfitEffect } from '../src/game/clothes';

describe('carrera y casa', () => {
  it('asciende con buenos turnos y sube el sueldo', () => {
    const s = newGame(3);
    const base = shiftPay(s);
    let promo: number | null = null;
    for (let i = 0; i < 6 && promo == null; i++) promo = addCareer(s, 1.5);
    expect(promo).toBe(1);
    expect(shiftPay(s)).toBeGreaterThan(base);
  });

  it('pide entrevista solo para trabajos mejores y bloquea un día si fallas', () => {
    const s = newGame(4);
    expect(needsInterview(s, 'courier_bike')).toBe(true);
    expect(needsInterview(s, 'courier_foot')).toBe(false);
    expect(interviewDone(s, 'courier_bike', 2, 4)).toBe(false);
    expect(interviewBlocked(s, 'courier_bike')).toBe(true);
    s.day += 1;
    expect(interviewBlocked(s, 'courier_bike')).toBe(false);
    expect(interviewDone(s, 'courier_bike', 3, 4)).toBe(true);
  });

  it('cambiar de trabajo reinicia el rango', () => {
    const s = newGame(5);
    s.jobRank = 2;
    s.owned.push('bike');
    expect(setJob(s, 'courier_bike').ok).toBe(true);
    expect(s.jobRank).toBe(0);
  });

  it('casas más grandes pagan más cuentas', () => {
    const s = newGame(6);
    const a = billsTotal(s, 1);
    s.expenses.housing = 'house';
    expect(billsTotal(s, 1)).toBeGreaterThan(a);
    expect(weeklyCosts(s)).toBeGreaterThanOrEqual(billsTotal(s, 1));
  });

  it('un set completo da bonus extra', () => {
    const o = { top: 'blazer', bottom: 'suit', shoes: 'formal', extra: 'watch' };
    expect(activeSets(o).map((x) => x.id)).toContain('exec');
    expect(outfitEffect(o).pay).toBeCloseTo(0.12 + 0.04 + 0.04 + 0.05 + 0.08);
  });

  it('el origen cambia el inicio', () => {
    const a = newGame(7); applyOrigin(a, 'street');
    expect(a.jobId).toBe('courier_bike');
    const b = newGame(7); applyOrigin(b, 'student');
    expect(b.courses).toContain('finance');
    expect(b.debt).toBe(200);
    const c = newGame(7); applyOrigin(c, 'family');
    expect(c.cash).toBe(150);
  });
});
