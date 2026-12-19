// Prueba completa: una partida desde el inicio jugada por un "bot" durante 140 días.
import { describe, expect, it } from 'vitest';
import { autoStep, buy, canStartWork, deposit, netWorth, newGame, resolveCrisis, resolveEvent, setJob, startCourse, startWork, tick } from '../src/game/engine';
import { applyOrigin, interviewDone, needsInterview } from '../src/game/career';
import { answerChat } from '../src/game/life';
import { EVENT_BY_ID } from '../src/game/events';
import { JOBS, COURSES } from '../src/game/data';
import { jobAvailable, moveHome } from '../src/game/engine';

describe('partida completa', () => {
  for (const [origin, region] of [['street', 'na'], ['student', 'eu'], ['family', 'as'], ['street', 'sa'], ['student', 'af']] as const) {
    it(`juega 140 días sin errores (${origin}, ${region})`, () => {
      const s = newGame(99 + origin.length + region.length * 7);
      s.region = region;
      s.avatar.name = 'Bot';
      applyOrigin(s, origin);
      s.tutorial = -1;
      let promos = 0;
      for (let t = 0; t < 140 * 144; t++) {
        if (s.gameOver) break;
        if (s.event) {
          const ev = EVENT_BY_ID[s.event];
          const i = ev.options.findIndex((o) => !o.cost || s.cash >= o.cost);
          resolveEvent(s, Math.max(0, i));
        }
        if (s.crisis) resolveCrisis(s, 1);
        for (const m of s.phone) if (m.chat && m.answered == null) answerChat(s, m.id, s.cash > 100 ? 0 : 1);
        if (!s.activity && canStartWork(s).ok) startWork(s, 1.3);
        if (!s.activity) autoStep(s);
        if (t % 144 === 0) {
          if (!s.studying) { const c = COURSES.find((c) => !s.courses.includes(c.id) && s.cash > c.cost * 2); if (c) startCourse(s, c.id); }
          const better = [...JOBS].reverse().find((j) => !j.soon && jobAvailable(s, j.id) && needsInterview(s, j.id));
          if (better && interviewDone(s, better.id, 3, 4)) setJob(s, better.id);
          if (s.cash > 300) deposit(s, Math.floor(s.cash / 3));
          if (s.courses.includes('finance') && s.cash > 200) buy(s, 'cfv', 1);
          if (s.cash > 1500 && s.expenses.housing === 'parents') moveHome(s, 'room');
        }
        const r0 = s.jobRank;
        tick(s);
        if (s.jobRank > r0) promos++;
        s.promo = null;
        s.levelUps = [];
      }
      console.log(origin, region, JSON.stringify({ day: Math.floor(s.day), worth: Math.round(netWorth(s)), lvl: s.level, ch: s.chapter, job: s.jobId, rank: s.jobRank, home: s.expenses.housing, debt: Math.round(s.debt) }));
      expect(s.gameOver).toBe(false);
      expect(s.shifts).toBeGreaterThan(60);
      expect(promos + (s.jobRank ?? 0)).toBeGreaterThan(0);
      expect(s.level).toBeGreaterThan(3);
      expect(s.chapter).toBeGreaterThanOrEqual(1);
      expect(Number.isFinite(netWorth(s))).toBe(true);
      expect(s.netHistory.length).toBeGreaterThan(100);
    });
  }
});
