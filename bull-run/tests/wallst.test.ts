import { expect, it } from 'vitest';
import { newGame, tick } from '../src/game/engine';
import { buyLuxury, dailySuspicion, foundFirm, getCaught, hireBroker, pumpAndDump, throwParty, upgradeOffice } from '../src/game/wallst';

it('la firma se funda con licencia y dinero, contrata y paga el viernes', () => {
  const s = newGame(11);
  s.cash = 20000;
  expect(foundFirm(s).ok).toBe(false); // sin licencia
  s.courses.push('license');
  expect(foundFirm(s).ok).toBe(true);
  expect(s.firm?.brokers).toBe(1);
  expect(hireBroker(s).ok).toBe(true);
  expect(hireBroker(s).ok).toBe(false); // el garaje solo tiene 2 sitios
  s.cash += 10000;
  expect(upgradeOffice(s).ok).toBe(true);
  expect(hireBroker(s).ok).toBe(true);
  const before = s.firm!.totalProfit;
  for (let i = 0; i < 144 * 7; i++) tick(s);
  expect(s.firm!.totalProfit).not.toBe(before);
});

it('los lujos piden nivel, dan fama y cobran mantenimiento', () => {
  const s = newGame(12);
  s.cash = 100000;
  expect(buyLuxury(s, 'car').ok).toBe(false); // nivel bajo
  s.level = 10;
  expect(buyLuxury(s, 'car').ok).toBe(true);
  expect(s.fame).toBeGreaterThanOrEqual(25);
  expect(throwParty(s).ok).toBe(true);
  expect(throwParty(s).ok).toBe(false); // una por semana
});

it('los tratos turbios suben la sospecha y te pueden atrapar', () => {
  const s = newGame(13);
  s.cash = 20000;
  s.courses.push('license');
  foundFirm(s);
  const r = pumpAndDump(s, () => 0.5);
  expect(r.ok).toBe(true);
  expect(s.suspicion).toBeGreaterThan(20);
  expect(pumpAndDump(s, () => 0.5).ok).toBe(false);
  s.suspicion = 100;
  expect(dailySuspicion(s, () => 0.9)).toBe('caught');
  const cash = s.cash;
  const fine = getCaught(s);
  expect(fine).toBeGreaterThan(0);
  expect(s.cash).toBeLessThan(cash);
  expect(s.suspicion).toBe(20);
});
