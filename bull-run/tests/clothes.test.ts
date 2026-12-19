import { expect, it } from 'vitest';
import { buyCloth, migrate, newGame, shiftPay, wearCloth } from '../src/game/engine';

it('comprar ropa la pone y da su beneficio', () => {
  const s = newGame(3);
  const base = shiftPay(s);
  s.cash = 500;
  expect(buyCloth(s, 'blazer').ok).toBe(true);
  expect(s.cash).toBe(80);
  expect(s.avatar.outfit.top).toBe('blazer');
  expect(shiftPay(s)).toBeGreaterThan(base);
  // Volver a la ropa básica no cuesta nada
  expect(wearCloth(s, 'tee').ok).toBe(true);
  expect(shiftPay(s)).toBe(base);
  expect(s.cash).toBe(80);
});

it('sin dinero no se compra', () => {
  const s = newGame(4);
  s.cash = 10;
  expect(buyCloth(s, 'watch').ok).toBe(false);
  expect(s.wardrobe).not.toContain('watch');
});

it('partidas viejas reciben ropa básica', () => {
  const old = newGame(5) as any;
  delete old.wardrobe;
  delete old.avatar.outfit;
  delete old.avatar.body;
  const s = migrate(old);
  expect(s.avatar.outfit.top).toBe('tee');
  expect(s.avatar.body).toBe('m');
  expect(s.wardrobe).toContain('jeans');
});
