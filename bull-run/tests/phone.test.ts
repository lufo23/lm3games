import { expect, it } from 'vitest';
import { acceptOffer, newGame, sendMsg, tick, unreadMsgs } from '../src/game/engine';

it('llegan mensajes al celular y las ofertas se pueden aceptar', () => {
  const s = newGame(51);
  for (let i = 0; i < 144 * 10; i++) {
    Object.assign(s.needs, { hunger: 80, energy: 80, fun: 80, health: 100 });
    tick(s);
  }
  expect(s.phone.length).toBeGreaterThan(0);
  expect(unreadMsgs(s)).toBeGreaterThan(0);

  const day = Math.floor(s.day);
  s.cash = 1000;
  sendMsg(s, 'shop', { es: 'oferta', en: 'sale' }, { kind: 'furn', arg: 'bed', amount: 50, until: day });
  const lvl = s.furniture.bed;
  expect(acceptOffer(s, s.phone[0].id).ok).toBe(true);
  expect(s.furniture.bed).toBe(lvl + 1);
  expect(s.cash).toBe(950);

  sendMsg(s, 'friend', { es: 'trabajo', en: 'job' }, { kind: 'job', arg: 'cashier', amount: 250, until: day });
  s.owned.push('bike');
  s.expenses.transport = 'bike';
  expect(acceptOffer(s, s.phone[0].id).ok).toBe(true);
  expect(s.jobId).toBe('cashier');

  sendMsg(s, 'boss', { es: 'viejo', en: 'old' }, { kind: 'gig', arg: 'gig_extra', amount: 40, until: day - 1 });
  expect(acceptOffer(s, s.phone[0].id).ok).toBe(false); // venció
});
