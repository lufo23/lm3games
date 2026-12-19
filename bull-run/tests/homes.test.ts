import { expect, it } from 'vitest';
import { homeHas, moveHome, newGame, startActivity, tick } from '../src/game/engine';

it('mudarse cobra la primera semana y abre lugares nuevos', () => {
  const s = newGame(41);
  expect(startActivity(s, 'shower').ok).toBe(false);
  expect(moveHome(s, 'room').ok).toBe(false); // sin dinero
  s.cash = 100;
  expect(moveHome(s, 'room').ok).toBe(true);
  expect(s.cash).toBe(40);
  expect(homeHas(s, 'shower')).toBe(true);
  expect(homeHas(s, 'gym')).toBe(false);
  s.needs.fun = 30;
  expect(startActivity(s, 'shower').ok).toBe(true);
  while (s.activity) tick(s);
  expect(s.needs.fun).toBeGreaterThan(35);
  s.cash = 1000;
  expect(moveHome(s, 'house').ok).toBe(true);
  s.needs.health = 50;
  expect(startActivity(s, 'gym').ok).toBe(true);
  while (s.activity) tick(s);
  expect(s.needs.health).toBeGreaterThan(55);
});
