import { expect, it } from 'vitest';
import { buy, checkChapter, migrate, newGame, sell } from '../src/game/engine';
import { CHAPTERS } from '../src/game/chapters';

it('completar las 3 metas pasa de capítulo y da el premio', () => {
  const s = newGame(7);
  expect(s.chapter).toBe(0);
  checkChapter(s);
  expect(s.chapter).toBe(0);
  s.shifts = 3;
  s.cash = 60;
  s.courses.push('finance');
  checkChapter(s);
  expect(s.chapter).toBe(1);
  expect(s.cash).toBe(60 + CHAPTERS[0].rewardCash + s.levelUps.reduce((t, l) => t + l.cash, 0));
  expect(s.cases.gold).toBe(1);
  expect(s.deco).toContain('lamp');
  expect(s.inbox.some((n) => n.title?.es.includes('Capítulo 1'))).toBe(true);
});

it('vender con ganancia suma a la ganancia en bolsa', () => {
  const s = newGame(8);
  s.cash = 1000;
  s.courses.push('finance');
  const id = 'cfv';
  expect(buy(s, id, 10).ok).toBe(true);
  s.stocks[id].price *= 2;
  expect(sell(s, id, 10).ok).toBe(true);
  expect(s.stats.profit).toBeGreaterThan(0);
});

it('el último capítulo gana el juego', () => {
  const s = newGame(9);
  s.chapter = CHAPTERS.length - 1;
  s.cash = 2_000_000;
  checkChapter(s);
  expect(s.won).toBe(true);
  expect(s.chapter).toBe(CHAPTERS.length);
});

it('partidas viejas avanzan sin premios hasta su capítulo', () => {
  const old = newGame(10) as any;
  delete old.chapter;
  old.shifts = 10;
  old.cash = 100;
  old.courses.push('finance');
  const s = migrate(old);
  expect(s.chapter).toBe(1);
  expect(s.cash).toBe(100);
});

it('la experiencia sube de nivel, da premio y maletines', async () => {
  const { addXp, xpNeeded, openCase } = await import('../src/game/progress');
  const s = newGame(9);
  const cash0 = s.cash;
  addXp(s, xpNeeded(1) + xpNeeded(2) + 5);
  expect(s.level).toBe(3);
  expect(s.xp).toBe(5);
  expect(s.levelUps.length).toBe(2);
  expect(s.cash).toBeGreaterThan(cash0);
  expect(s.cases.normal).toBe(1); // nivel 3 da maletín
  let k = 0.1;
  const r = openCase(s, false, () => (k = (k + 0.37) % 1));
  expect(r).not.toBeNull();
  expect(s.cases.normal).toBe(0);
  expect(openCase(s, false, () => 0.5)).toBeNull();
});
