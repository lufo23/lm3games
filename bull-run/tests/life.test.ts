import { describe, expect, it } from 'vitest';
import { newGame, sendMsg } from '../src/game/engine';
import { answerChat, pickStory, worthSeries } from '../src/game/life';
import { CHAPTERS } from '../src/game/chapters';

describe('vida', () => {
  it('responder un chat aplica el efecto una sola vez', () => {
    const s = newGame(31);
    s.cash = 100;
    sendMsg(s, 'friend', { es: 'x', en: 'x' });
    s.phone[0].chat = 'diego_money';
    const id = s.phone[0].id, k0 = s.contacts;
    expect(answerChat(s, id, 0)).toBe(true);
    expect(s.cash).toBe(70);
    expect(s.contacts).toBe(k0 + 3);
    expect(answerChat(s, id, 0)).toBe(false);
    expect(s.cash).toBe(70);
  });

  it('las salidas tienen historias', () => {
    expect(pickStory('cinema', 0.5)).not.toBeNull();
    expect(pickStory('gig_flyers', 0.5)).toBeNull();
  });

  it('hay 10 capítulos y la serie del gráfico usa el historial', () => {
    expect(CHAPTERS.length).toBe(10);
    const s = newGame(32);
    s.netHistory = Array.from({ length: 20 }, (_, i) => i * 10);
    expect(worthSeries(s, 'week')).toHaveLength(7);
    const all = worthSeries(s, 'all');
    expect(all[all.length - 1]).toBe(190);
  });
});
