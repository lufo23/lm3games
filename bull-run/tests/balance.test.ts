import { expect, it } from 'vitest';
import { newGame, setAutopilot, tick, netWorth } from '../src/game/engine';

it('con piloto automático se sobrevive 8 semanas sin bancarrota', () => {
  for (const seed of [1, 2, 3]) {
    const s = newGame(seed);
    s.avatar.name = 'x';
    let minHealth = 100;
    for (let i = 0; i < 144 * 56; i++) {
      if (s.event) s.event = null;
      if (s.crisis) s.crisis = null;
      if (!s.autopilot) setAutopilot(s, true, 'week');
      tick(s);
      minHealth = Math.min(minHealth, s.needs.health);
    }
    console.log(seed, 'cash', Math.round(s.cash), 'debt', Math.round(s.debt), 'worth', Math.round(netWorth(s)), 'minHealth', Math.round(minHealth), 'hospital', s.stats.hospital, 'shifts', s.shifts, 'meals', s.stats.meals);
    expect(s.gameOver).toBe(false);
  }
});
