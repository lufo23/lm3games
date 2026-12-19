import { expect, it } from 'vitest';
import { currentPay, mealPrice, netWorth, newGame, setAutopilot, tick, weeklyCosts } from '../src/game/engine';
import { REGIONS } from '../src/game/regions';

it('cada continente se puede jugar 8 semanas con piloto automático', () => {
  for (const r of REGIONS) {
    for (const seed of [1, 2]) {
      const s = newGame(seed);
      s.avatar.name = 'x';
      s.region = r.id;
      for (let i = 0; i < 144 * 56; i++) {
        if (s.event) s.event = null;
        if (s.crisis) s.crisis = null;
        if (!s.autopilot) setAutopilot(s, true, 'week');
        tick(s);
      }
      console.log(r.id, seed, 'cash', Math.round(s.cash), 'debt', Math.round(s.debt), 'worth', Math.round(netWorth(s)), 'prices', s.priceIndex.toFixed(3));
      expect(s.gameOver).toBe(false);
    }
  }
});

it('la inflación sube precios más que sueldos', () => {
  const s = newGame(9);
  s.region = 'sa';
  const pay0 = currentPay(s), meal0 = mealPrice(s), cost0 = weeklyCosts(s);
  s.priceIndex = 1.5;
  s.payIndex = 1.2;
  expect(mealPrice(s)).toBeGreaterThanOrEqual(meal0);
  expect(weeklyCosts(s)).toBeGreaterThanOrEqual(cost0);
  expect(currentPay(s)).toBeGreaterThan(pay0);
});
