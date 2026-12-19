import { expect, it } from 'vitest';
import { netWorth, newGame, tick } from '../src/game/engine';
import { breakTerm, candlesOf, checkAlerts, ipoBuy, loanMax, openTerm, repayLoan, resolveIpos, setAlert, takeLoan, termsValue } from '../src/game/invest';

it('guarda velas diarias y alertas de precio', () => {
  const s = newGame(21);
  for (let i = 0; i < 144 * 3; i++) tick(s);
  expect(s.stocks.tcr.candles!.length).toBeGreaterThanOrEqual(3);
  expect(candlesOf(s, 'tcr', 7).length).toBeGreaterThan(1);
  setAlert(s, 'tcr', s.stocks.tcr.price * 0.5);
  s.stocks.tcr.price *= 0.4;
  expect(checkAlerts(s).length).toBe(1);
  expect(s.alerts.length).toBe(0);
});

it('salida a bolsa: reservas y al día siguiente se vende sola', () => {
  const s = newGame(22);
  s.cash = 1000;
  s.ipoOffer = { icon: '🤖', name: { es: 'X', en: 'X' }, until: 1 };
  expect(ipoBuy(s, 500).ok).toBe(true);
  expect(s.cash).toBe(500);
  s.day = 1.1;
  const r = resolveIpos(s, () => 0.5);
  expect(r.length).toBe(1);
  expect(s.cash).toBeGreaterThan(500);
});

it('plazo fijo y préstamo cuentan en el patrimonio', () => {
  const s = newGame(23);
  s.cash = 5000;
  const nw = netWorth(s);
  expect(openTerm(s, 2000).ok).toBe(true);
  expect(termsValue(s)).toBe(2000);
  expect(netWorth(s)).toBeCloseTo(nw);
  expect(breakTerm(s, 0).ok).toBe(true);
  expect(s.cash).toBe(5000);
  const max = loanMax(s, netWorth(s));
  expect(takeLoan(s, max + 100, netWorth(s)).ok).toBe(false);
  expect(takeLoan(s, 500, netWorth(s)).ok).toBe(true);
  expect(netWorth(s)).toBeCloseTo(nw);
  expect(repayLoan(s, 500).ok).toBe(true);
  expect(s.loan).toBe(0);
});
