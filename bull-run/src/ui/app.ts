// Interfaz del juego: la casa (canvas), la barra de arriba, el menú de acciones,
// la PC del personaje (bolsa, banco, trabajo, gastos, tienda) y las ventanas.

import morphdom from 'morphdom';
import {
  HOMES, PLACE_NAME, COFFEE_PER_DAY, COFFEE_PRICE, COURSES, COURSE_BY_ID, DECO, GROUPS, TUTORIAL, WEEKDAYS, EXPENSES, EXPENSE_CATS, FURNITURE, FURNITURE_SLOTS, HAIRS, HAIR_STYLES, JOBS, JOB_BY_ID,
  LESSONS, PANTS, SECTORS, SHIRTS, SKINS, STAGES, STOCKS, STOCK_BY_ID,
} from '../game/data';
import {
  activityDef, acceptOffer, unreadMsgs, buy, moveHome, weekdayOf, canGoOut, canStartWork, crisisText, goOut, resolveCrisis, resolveEvent, setAutopilot, startWork, weekday, groupOf, groupOpen, isNight, mealPrice, buyDeco, buyCloth, optCost, jobPay, homePrice, homeValue, buyFurniture, canInvest, clockMinutes, courseHours, currentPay, deposit, expenseOpt,
  jobAvailable, maxBuy, migrate, netWorth, newGame, payDebt, portfolioValue, seesRumorOdds, sell, setExpense, setJob, shiftPay,
  stageIndex, learn, startActivity, startCourse, stopActivity, tick, weeklyCosts, withdraw, type Result,
} from '../game/engine';
import { EVENT_BY_ID } from '../game/events';
import { CHAPTERS, goalDone } from '../game/chapters';
import { BROKER_SALARY, FIRM_COST, LUXURY, LUX_BY_ID, OFFICES, buyLuxury, canFoundFirm, canSpeech, firmWeekly, foundFirm, giveSpeech, hireBroker, hireCost, partyCost, pumpAndDump, throwParty, upgradeOffice } from '../game/wallst';
import { openCase, streakReward, viewTier, VIEW_NAMES, xpNeeded, type CaseReward } from '../game/progress';
import { REGIONS, REGION_BY_ID, regionOf } from '../game/regions';
import { CLOTHES, CLOTH_SLOTS, effectText, outfitEffect } from '../game/clothes';
import { deleteSave, loadGame, loadMeta, saveGame, saveMeta } from '../game/save';
import { ACHIEVEMENTS, updateMeta } from '../game/achievements';
import { setAudio, setMusicMode, setVolumes, sfx, unlock } from './audio';
import { gameView, miniForDay, newMiniGame, miniClick, miniTick, type MiniGame, type MiniKind } from './minigames';
import { MISSION_BY_ID, OUTINGS, isWeekend } from '../game/weekend';
import type { ActivityKind, ExpenseCat, FurnitureSlot, GameState, Notice, Speed } from '../game/types';
import { drawAvatar } from './avatar';
import { esc, money, pct, sparkline } from './format';
import { t, type Key } from './i18n';
import { createScene, type ObjId } from './scene';

type Tab = 'desk' | 'home' | 'market' | 'portfolio' | 'bank' | 'work' | 'firm' | 'lux' | 'expenses' | 'shop' | 'clothes';
const TABS: Tab[] = ['desk', 'home', 'market', 'portfolio', 'bank', 'work', 'firm', 'lux', 'expenses', 'shop', 'clothes'];

/** Segundos reales por tick (10 minutos del juego) en velocidad x1. */
const REAL_SEC_PER_TICK = 2.1;
/** Ticks por segundo mientras se adelanta el reloj (dormir, trabajar, estudiar). */
const FAST_TICKS_PER_SEC = 40;

const ICONS: Record<Tab, string> = {
  desk: '<path d="M3 5h18v11H3zM8 20h8M12 16v4"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  market: '<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
  portfolio: '<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M9 7V5h6v2"/>',
  bank: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>',
  work: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 5-7 8-7s7 2 8 7"/>',
  expenses: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  shop: '<path d="M4 7h16l-1.5 12h-13z"/><path d="M9 7a3 3 0 016 0"/>',
  firm: '<path d="M4 21V7l8-4 8 4v14M9 21v-5h6v5M8 10h2M14 10h2M8 13h2M14 13h2"/>',
  lux: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l3 6 3-6"/>',
  clothes: '<path d="M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-2.5 3-4 3s-3-1-4-3z"/>',
};

const OBJ_ACTIONS: Record<ObjId, ActivityKind[]> = {
  bed: ['sleep'],
  kitchen: ['eat', 'coffee'],
  sofa: ['tv'],
  desk: ['pc', 'study'],
  door: ['work'],
  shower: ['shower'],
  balcony: ['relax'],
  gym: ['gym'],
  office: ['study'],
};

interface UI {
  tab: Tab;
  stockId: string | null;
  modal: Notice | null;
  settings: boolean;
  confirmNew: boolean;
  toast: { text: string; bad: boolean; until: number } | null;
  menu: ObjId | null;
  nameDraft: string;
  game: MiniGame | null;
  screen: 'title' | 'game';
  pause: boolean;
  panel: 'achs' | 'how' | 'credits' | 'confirmNew' | null;
  optTab: 'sound' | 'screen' | 'game' | 'guide' | 'save';
  phone: boolean;
  phoneApp: 'home' | 'msgs' | 'bank' | 'news';
  goals: boolean;
  wallet: boolean;
  skip: boolean;
  notes: Note[];
  floats: { id: number; amount: number; until: number }[];
  caseOpen: { gold: boolean; reward: CaseReward | null; at: number } | null;
  streakShow: { streak: number; cash: number; gold: boolean; case: boolean } | null;
  gameFor: 'work' | 'speech';
  epic: { kind: 'bell' | 'rain'; text: string; sub?: string; until: number } | null;
}

interface Note { id: number; text: string; kind: 'good' | 'bad' | 'info' | 'msg' | 'learn'; until: number; notice?: Notice; }

const WHO: Record<string, [string, string, string]> = {
  mom: ['👩', 'Mamá', 'Mom'], friend: ['🧑', 'Diego (amigo)', 'Diego (friend)'], boss: ['👔', 'Tu jefe', 'Your boss'],
  bank: ['🏦', 'Banco', 'Bank'], sec: ['🏛️', 'Comisión de Valores', 'Securities Commission'], shop: ['🛋️', 'Tienda de muebles', 'Furniture store'],
};
const shorten = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);

export function startApp(root: HTMLElement, restored?: GameState): () => GameState {
  let s: GameState;
  try {
    const saved = restored ?? loadGame();
    s = saved ? migrate(saved) : newGame();
  } catch {
    s = newGame();
  }
  const ui: UI = { tab: 'desk', stockId: null, modal: null, settings: false, confirmNew: false, toast: null, menu: null, nameDraft: s.avatar.name, game: null, phone: false, phoneApp: 'home', goals: false, wallet: false, skip: false, notes: [], floats: [], caseOpen: null, streakShow: null, gameFor: 'work', epic: null, screen: restored ? 'game' : 'title', pause: false, panel: null, optTab: 'sound' };
  const meta = loadMeta();
  setAudio(s.settings.music, s.settings.sfx);
  root.addEventListener('pointerdown', () => unlock(), { capture: true });
  addEventListener('keydown', () => unlock(), { capture: true });
  let prevShifts = s.shifts, prevChapter = s.chapter, prevMissions = s.stats.missions, prevMsgs = s.nextMsgId;
  const L = () => s.settings.lang;
  const tx = (k: Key) => t(L(), k);
  const m = (n: number, d?: number) => money(n, L(), d);
  const es = () => L() === 'es';
  let noteId = 1;
  let prevCash = s.cash, cashDelta = 0, lastFloat = 0;
  /** Aviso pequeño a un lado de la pantalla que se va solo. */
  function pushNote(text: string, kind: Note['kind'] = 'info', notice?: Notice, ms = 4200) {
    ui.notes.unshift({ id: noteId++, text, kind, until: performance.now() + ms, notice });
    if (ui.notes.length > 4) ui.notes.length = 4;
  }
  /** Avisos que no necesitan una ventana grande. */
  const isSmall = (n: Notice) => n.kind === 'learn' || (!n.title && (n.kind === 'info' || n.kind === 'good'));

  // Estructura fija: el canvas de la casa y una capa de interfaz encima.
  root.innerHTML = '<div class="game"><canvas class="scene"></canvas><div class="hudlayer"></div><div class="joy" aria-hidden="true"><i></i></div></div>';
  const canvas = root.querySelector<HTMLCanvasElement>('canvas.scene')!;
  const layer = root.querySelector<HTMLElement>('.hudlayer')!;
  const joyEl = root.querySelector<HTMLElement>('.joy')!;
  const creating = () => ui.screen === 'game' && !s.avatar.name;
  const inGame = () => ui.screen === 'game';
  const pcOpen = () => s.activity?.kind === 'pc';

  const scene = createScene(canvas, () => s, (id) => {
    if (creating() || ui.modal || ui.settings) return;
    ui.menu = id;
    render();
  });

  // ---------- Joystick en pantalla (celular) ----------
  let joyId: number | null = null;
  const joyMove = (ev: PointerEvent) => {
    const r = joyEl.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (ev.clientX - cx) / (r.width / 2), dy = (ev.clientY - cy) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    const knob = joyEl.querySelector('i') as HTMLElement;
    knob.style.transform = `translate(${dx * 28}px, ${dy * 28}px)`;
    scene.setJoystick(Math.abs(dx) < 0.15 ? 0 : dx, Math.abs(dy) < 0.15 ? 0 : dy);
  };
  joyEl.addEventListener('pointerdown', (ev) => { joyId = ev.pointerId; joyEl.setPointerCapture(ev.pointerId); ui.menu = null; joyMove(ev); });
  joyEl.addEventListener('pointermove', (ev) => { if (ev.pointerId === joyId) joyMove(ev); });
  const joyEnd = (ev: PointerEvent) => {
    if (ev.pointerId !== joyId) return;
    joyId = null;
    (joyEl.querySelector('i') as HTMLElement).style.transform = '';
    scene.setJoystick(0, 0);
  };
  joyEl.addEventListener('pointerup', joyEnd);
  joyEl.addEventListener('pointercancel', joyEnd);

  addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement)?.closest?.('input')) return;
    const k = e.key.toLowerCase();
    if (k === 'e' || k === ' ') {
      const near = scene.nearby();
      if (near && !pcOpen() && !creating()) { ui.menu = near; render(); e.preventDefault(); }
    } else if (k === 'c' && inGame() && !creating() && !ui.game && !ui.modal) {
      togglePhone();
      render();
    } else if (k === 'escape') {
      if (!inGame() || creating()) return;
      if (ui.phone) togglePhone();
      else if (pcOpen() && ui.tab !== 'desk') { ui.tab = 'desk'; ui.stockId = null; }
      else if (pcOpen()) stopActivity(s);
      else if (!ui.menu && !ui.modal && !ui.game) ui.pause = !ui.pause;
      ui.menu = null;
      render();
    }
  });

  // ---------- Bucle de tiempo ----------
  let acc = 0;
  let last = performance.now();
  let lastRender = 0;
  let lastSave = 0;

  function frame(now: number) {
    try {
      step(now);
    } catch (err) {
      console.error(err);
    }
    requestAnimationFrame(frame);
  }

  function step(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const paused = !inGame() || ui.pause || !!ui.panel || s.gameOver || (s.won && !s.wonSeen) || !!ui.modal || ui.settings || creating() || !!ui.game || !!s.event || !!s.crisis || (!!ui.menu && !s.activity) || pcOpen() || ui.phone || !!ui.caseOpen || !!ui.streakShow || ui.epic?.kind === 'bell' || (inGame() && !creating() && s.levelUps.length > 0);
    const sp = s.settings.speed;
    if (!paused && sp > 0) {
      const a = s.activity;
      const fast = s.autopilot || (a && activityDef(s, a.kind).fast);
      acc += dt * (fast ? FAST_TICKS_PER_SEC : sp / REAL_SEC_PER_TICK);
      let n = 0;
      while (acc >= 1 && n++ < 200) {
        acc -= 1;
        tick(s);
      }
      if (acc > 5) acc = 0;
    }
    while (inGame() && s.inbox.length && isSmall(s.inbox[0])) {
      const n = s.inbox.shift()!;
      if (n.kind === 'learn') pushNote(`📘 ${tx('learned')}: ${n.title ? n.title[L()] : ''} · ${es() ? 'toca para leer' : 'tap to read'}`, 'learn', n, 7000);
      else pushNote(n.text[L()], n.kind === 'good' ? 'good' : 'info', undefined, 5000);
      sfx('good');
    }
    if (inGame() && !ui.modal && s.inbox.length) {
      ui.modal = s.inbox.shift()!;
      sfx(ui.modal.kind === 'bad' ? 'bad' : ui.modal.kind === 'good' ? 'coin' : 'good');
    }
    // Números flotantes cuando cambia el efectivo.
    if (s.cash !== prevCash) { cashDelta += s.cash - prevCash; prevCash = s.cash; }
    if (Math.abs(cashDelta) >= 1 && now - lastFloat > 350) {
      ui.floats.push({ id: noteId++, amount: cashDelta, until: now + 1600 });
      if (cashDelta >= 100) sfx('cash');
      if (cashDelta >= 1000 && !ui.epic) ui.epic = { kind: 'rain', text: `+${m(cashDelta, 0)}`, until: now + 2600 };
      if (ui.floats.length > 3) ui.floats.shift();
      cashDelta = 0; lastFloat = now;
    } else if (Math.abs(cashDelta) < 1 && now - lastFloat > 2000) cashDelta = 0;
    ui.floats = ui.floats.filter((f) => f.until > now);
    if (ui.epic && ui.epic.kind === 'rain' && now > ui.epic.until) ui.epic = null;
    if (s.shifts > prevShifts) sfx('coin');
    if (s.stats.missions > prevMissions) sfx('success');
    if (s.nextMsgId > prevMsgs) {
      sfx('msg');
      const msg = s.phone[0];
      if (msg && !ui.phone) pushNote(`${WHO[msg.from]?.[0] ?? '💬'} ${WHO[msg.from]?.[es() ? 1 : 2] ?? ''}: ${shorten(msg.text[L()], 60)}`, 'msg', undefined, 6500);
    }
    prevMsgs = s.nextMsgId;
    prevShifts = s.shifts;
    if (s.chapter > prevChapter) sfx('success');
    prevChapter = s.chapter;
    prevMissions = s.stats.missions;
    if (ui.game && miniTick(ui.game, now)) render();
    if (ui.toast) { pushNote(ui.toast.text, ui.toast.bad ? 'bad' : 'good'); ui.toast = null; }
    if (ui.notes.length && ui.notes.some((x) => x.until < now)) ui.notes = ui.notes.filter((x) => x.until >= now);
    scene.render(dt);
    drawPreview();
    if (inGame() && !creating()) { updateTutorial(); progressTick(); }
    if (now - lastRender > 200) {
      if (inGame() && !creating()) {
        const fresh = updateMeta(meta, s, netWorth(s));
        if (fresh.length) {
          sfx('achievement');
          ui.toast = { text: `🏆 ${es() ? 'Logro' : 'Achievement'}: ${fresh.map((a) => a.name[L()]).join(', ')}`, bad: false, until: now + 3500 };
          saveMeta(meta);
        }
      }
      render();
      lastRender = now;
    }
    if (now - lastSave > 5000) {
      saveGame(s);
      saveMeta(meta);
      lastSave = now;
    }
  }

  function togglePhone() {
    ui.phone = !ui.phone;
    ui.menu = null;
    ui.phoneApp = ui.phone && unreadMsgs(s) ? 'msgs' : 'home';
    if (ui.phone) ui.notes = ui.notes.filter((x) => x.kind !== 'msg');
    else s.phone.forEach((x) => (x.read = true));
    sfx('click');
  }

  // ---------- Acciones ----------
  function run(r: Result) {
    if (!r.ok) {
      ui.toast = { text: r.reason[L()], bad: true, until: performance.now() + 2600 };
      sfx('error');
    }
    render();
  }

  layer.addEventListener('input', (ev) => {
    const el = ev.target as HTMLInputElement;
    if (el.id === 'avname') ui.nameDraft = el.value.slice(0, 16);
    const key = el.dataset.range as 'musicVol' | 'sfxVol' | undefined;
    if (key) {
      s.settings[key] = Number(el.value);
      const num = el.parentElement?.querySelector('.volnum');
      if (num) num.textContent = `${el.value}%`;
      applyPrefs();
    }
  });

  layer.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    const act = el.dataset.act!;
    if ((ev as MouseEvent).detail > 0 && el instanceof HTMLButtonElement) el.blur();
    const arg = el.dataset.arg ?? '';
    const n = Number(el.dataset.n ?? 0);
    if (act === 'do' && arg === 'eat') sfx('eat');
    else if (act === 'do' && arg === 'coffee') sfx('sip');
    else if (act === 'workNormal' || act === 'out' || (act === 'miniEnd' && arg === 'go')) sfx('door');
    else if (act !== 'mini') sfx('click');
    switch (act) {
      case 'tab': ui.tab = arg as Tab; ui.stockId = null; break;
      case 'speed': s.settings.speed = Number(arg) as Speed; break;
      case 'stock': ui.stockId = arg; ui.tab = 'market'; break;
      case 'back': ui.stockId = null; break;
      case 'buy': return run(buy(s, arg, n === -1 ? maxBuy(s, arg) : n));
      case 'sell': return run(sell(s, arg, n === -1 ? s.holdings[arg]?.shares ?? 0 : n));
      case 'deposit': return run(deposit(s, n === -1 ? s.cash : n));
      case 'withdraw': return run(withdraw(s, n === -1 ? s.savings : n));
      case 'paydebt': return run(payDebt(s));
      case 'course': return run(startCourse(s, arg));
      case 'job': {
        const was = s.jobId;
        const r = setJob(s, arg);
        if (r.ok && arg === 'broker' && was !== 'broker') { ui.epic = { kind: 'bell', text: es() ? '¡Eres corredor de bolsa!' : 'You are a stockbroker!', sub: es() ? 'Bienvenido al piso de la bolsa: gritos, teléfonos y comisiones grandes.' : 'Welcome to the trading floor: shouting, phones and big commissions.', until: performance.now() + 60000 }; sfx('bell'); }
        return run(r);
      }
      case 'furn': return run(buyFurniture(s, arg as FurnitureSlot));
      case 'deco': return run(buyDeco(s, arg));
      case 'cloth': { const had = s.wardrobe.includes(arg); const r = buyCloth(s, arg); if (r.ok && !had) sfx('coin'); return run(r); }
      case 'move': return run(moveHome(s, arg));
      case 'phone': togglePhone(); break;
      case 'phoneApp': ui.phoneApp = arg as UI['phoneApp']; if (arg === 'msgs') setTimeout(() => { s.phone.forEach((x) => (x.read = true)); }, 1500); break;
      case 'note': {
        const nt = ui.notes.find((x) => x.id === n);
        ui.notes = ui.notes.filter((x) => x.id !== n);
        if (nt?.notice) ui.modal = nt.notice;
        else if (nt?.kind === 'msg') { ui.phone = true; ui.phoneApp = 'msgs'; ui.menu = null; }
        break;
      }
      case 'wallet': ui.wallet = !ui.wallet; break;
      case 'firmFound': {
        const r = foundFirm(s);
        if (r.ok) { ui.epic = { kind: 'bell', text: es() ? '¡Fundaste tu firma!' : 'You founded your firm!', sub: es() ? `Tocas la campana de la bolsa. Nace "${s.avatar.name} & Asociados".` : `You ring the market bell. "${s.avatar.name} & Partners" is born.`, until: performance.now() + 60000 }; sfx('bell'); sfx('crowd'); }
        return run(r);
      }
      case 'firmHire': { const r = hireBroker(s); if (r.ok) sfx('cash'); return run(r); }
      case 'firmOffice': { const r = upgradeOffice(s); if (r.ok) { sfx('bell'); ui.epic = { kind: 'rain', text: es() ? '¡Oficina nueva!' : 'New office!', until: performance.now() + 2600 }; } return run(r); }
      case 'firmSpeech': {
        if (!canSpeech(s)) return run({ ok: false, reason: { es: 'Ya diste el discurso de esta semana.', en: 'You already gave this week\'s speech.' } });
        ui.gameFor = 'speech';
        ui.game = newMiniGame('speech', L());
        break;
      }
      case 'firmPump': { const r = pumpAndDump(s, Math.random); if (r.ok) { sfx('cash'); learn(s, 'insider'); pushNote(`📢 +${m((r as { gain?: number }).gain ?? 0, 0)} · 🚨 ${es() ? 'Sospecha' : 'Suspicion'} ${Math.round(s.suspicion)}%`, 'bad', undefined, 5000); } return run(r); }
      case 'lux': { const r = buyLuxury(s, arg); if (r.ok) { sfx('cash'); learn(s, 'fame'); ui.epic = { kind: 'rain', text: `${LUX_BY_ID[arg].icon} ${LUX_BY_ID[arg].name[L()]}`, until: performance.now() + 2600 }; } return run(r); }
      case 'party': { const r = throwParty(s); if (r.ok) { sfx('crowd'); ui.epic = { kind: 'rain', text: es() ? '🎉 ¡Fiestón!' : '🎉 Epic party!', until: performance.now() + 2600 }; } return run(r); }
      case 'epicOk': ui.epic = null; break;
      case 'levelOk': s.levelUps.shift(); break;
      case 'streakOk': ui.streakShow = null; break;
      case 'caseOpen': {
        const gold = arg === 'gold';
        if (ui.caseOpen) {
          if (ui.caseOpen.reward) ui.caseOpen = null;
          break;
        }
        if (gold ? s.cases.gold <= 0 : s.cases.normal <= 0) break;
        ui.caseOpen = { gold, reward: null, at: performance.now() };
        setTimeout(() => {
          if (!ui.caseOpen || ui.caseOpen.reward) return;
          ui.caseOpen.reward = openCase(s, gold, Math.random);
          sfx('success');
          saveGame(s);
          render();
        }, 1100);
        break;
      }
      case 'caseClose': if (ui.caseOpen?.reward) ui.caseOpen = null; break;
      case 'caseNext': {
        if (!ui.caseOpen?.reward) break;
        const gold = s.cases.gold > 0;
        ui.caseOpen = { gold, reward: null, at: performance.now() };
        setTimeout(() => {
          if (!ui.caseOpen || ui.caseOpen.reward) return;
          ui.caseOpen.reward = openCase(s, gold, Math.random);
          sfx('success');
          saveGame(s);
          render();
        }, 1100);
        break;
      }
      case 'skip': ui.skip = !ui.skip; break;
      case 'offer': { const r = acceptOffer(s, n); if (r.ok) { sfx('coin'); if (s.activity?.kind === 'out') { ui.phone = false; s.phone.forEach((x) => (x.read = true)); } } return run(r); }
      case 'expense': {
        const [cat, id] = arg.split(':');
        return run(setExpense(s, cat as ExpenseCat, id));
      }
      case 'workGame': {
        ui.menu = null;
        const r = canStartWork(s);
        if (!r.ok) return run(r);
        ui.game = newMiniGame(miniForDay(s.jobId, s.day), L());
        break;
      }
      case 'workNormal': ui.menu = null; return run(startWork(s, 1));
      case 'mini': {
        if (!ui.game) break;
        const c0 = ui.game.correct, w0 = ui.game.wrong;
        miniClick(ui.game, arg, performance.now());
        if (ui.game.correct > c0) sfx('good');
        else if (ui.game.wrong > w0) sfx('bad');
        else sfx('click');
        if (ui.game.phase === 'done' && c0 !== ui.game.correct) sfx('success');
        break;
      }
      case 'miniEnd': {
        const g = ui.game;
        ui.game = null;
        if (g && arg === 'go' && ui.gameFor === 'speech') { ui.gameFor = 'work'; const r = giveSpeech(s, g.mult); if (r.ok && g.mult >= 1.2) sfx('crowd'); return run(r); }
        ui.gameFor = 'work';
        if (g && arg === 'go') return run(startWork(s, g.mult));
        break;
      }
      case 'event': return run(resolveEvent(s, n));
      case 'crisis': return run(resolveCrisis(s, n));
      case 'out': ui.menu = null; return run(goOut(s, arg));
      case 'auto': ui.menu = null; ui.skip = false; return run(setAutopilot(s, arg !== 'off', arg === 'week' ? 'week' : 'day'));
      case 'do': {
        ui.menu = null;
        if (arg === 'pc') { ui.tab = 'desk'; ui.stockId = null; }
        // Si el juego estaba en pausa, al empezar algo el tiempo vuelve a correr.
        if (arg !== 'pc' && s.settings.speed === 0) s.settings.speed = s.settings.startSpeed || 1;
        return run(startActivity(s, arg as ActivityKind));
      }
      case 'interact': { const near = scene.nearby(); if (near) ui.menu = near; break; }
      case 'goals': ui.goals = !ui.goals; break;
      case 'wonOk': s.wonSeen = true; break;
      case 'closeMenu': ui.menu = null; break;
      case 'skipTut': s.tutorial = -1; break;
      case 'closePc': stopActivity(s); ui.stockId = null; break;
      case 'stopAct': stopActivity(s); break;
      case 'closeModal': ui.modal = null; break;
      case 'settings': ui.settings = true; ui.confirmNew = false; break;
      case 'pause': ui.pause = true; ui.menu = null; break;
      case 'region': if (creating()) s.region = (REGION_BY_ID[arg]?.id ?? 'na'); break;
      case 'optTab': ui.optTab = arg as UI['optTab']; ui.confirmNew = false; break;
      case 'bigText': s.settings.bigText = arg === 'big'; applyPrefs(); break;
      case 'joyMode': s.settings.joystick = arg === 'on' ? 'on' : arg === 'off' ? 'off' : 'auto'; applyPrefs(); break;
      case 'startSpeed': s.settings.startSpeed = (Number(arg) || 1) as Speed; break;
      case 'replayTut': s.tutorial = 0; ui.settings = false; ui.pause = false; if (!inGame() && s.avatar.name) ui.screen = 'game'; break;
      case 'fullscreen': void toggleFullscreen(); break;
      case 'resume': ui.pause = false; break;
      case 'saveNow': saveGame(s); saveMeta(meta); ui.toast = { text: es() ? '💾 Partida guardada' : '💾 Game saved', bad: false, until: performance.now() + 2000 }; break;
      case 'quit': ui.pause = false; ui.menu = null; ui.phone = false; if (pcOpen()) stopActivity(s); ui.screen = 'title'; saveMeta(meta); break;
      case 'continue': ui.screen = 'game'; ui.panel = null; s.settings.speed = s.settings.startSpeed; break;
      case 'titleNew': if (s.avatar.name) ui.panel = 'confirmNew'; else { ui.screen = 'game'; ui.panel = null; } break;
      case 'panel': ui.panel = arg as UI['panel']; break;
      case 'closePanel': ui.panel = null; break;
      case 'confirmNewYes': {
        const lang = L();
        const keep = { ...s.settings };
        deleteSave();
        s = newGame(undefined, lang);
        s.settings = { ...keep, speed: keep.startSpeed };
        meta.runs++;
        saveMeta(meta);
        Object.assign(ui, { tab: 'desk', stockId: null, modal: null, settings: false, confirmNew: false, menu: null, nameDraft: '', game: null, panel: null, screen: 'game' });
        break;
      }
      case 'closeSettings': ui.settings = false; break;
      case 'lang': s.settings.lang = arg === 'en' ? 'en' : 'es'; document.documentElement.lang = s.settings.lang; break;
      case 'edu': s.settings.edu = !s.settings.edu; break;
      case 'music': s.settings.music = !s.settings.music; setAudio(s.settings.music, s.settings.sfx); break;
      case 'sfx': s.settings.sfx = !s.settings.sfx; setAudio(s.settings.music, s.settings.sfx); break;
      case 'askNew': ui.confirmNew = true; break;
      case 'cancelNew': ui.confirmNew = false; break;
      case 'newGame': {
        const lang = L();
        const keep = { ...s.settings };
        deleteSave();
        s = newGame(undefined, lang);
        s.settings = { ...keep, speed: keep.startSpeed };
        Object.assign(ui, { tab: 'desk', stockId: null, modal: null, settings: false, confirmNew: false, menu: null, nameDraft: '', game: null });
        break;
      }
      case 'restart': {
        const lang = L();
        const keep = { ...s.settings };
        const avatar = { ...s.avatar };
        deleteSave();
        s = newGame(undefined, lang);
        s.settings = { ...keep, speed: keep.startSpeed };
        s.avatar = avatar;
        s.tutorial = -1;
        meta.runs++;
        saveMeta(meta);
        Object.assign(ui, { tab: 'desk', stockId: null, modal: null, settings: false, confirmNew: false, menu: null, game: null });
        break;
      }
      case 'av': {
        const [k, v] = arg.split(':');
        if (k === 'body') {
          s.avatar.body = v === 'f' ? 'f' : 'm';
          if (v === 'f' && s.avatar.hairStyle === 0) s.avatar.hairStyle = 1;
          if (v === 'm' && s.avatar.hairStyle === 1) s.avatar.hairStyle = 0;
        } else (s.avatar as unknown as Record<string, number>)[k] = Number(v);
        break;
      }
      case 'createDone': {
        const name = ui.nameDraft.trim();
        if (!name) return run({ ok: false, reason: { es: 'Escribe un nombre.', en: 'Type a name.' } });
        s.avatar.name = name;
        s.settings.speed = s.settings.startSpeed;
        s.inbox.push({ kind: 'info', title: { es: `¡Hola, ${name}!`, en: `Hi, ${name}!` }, text: {
          es: 'Empiezas con $0, viviendo en casa de tus padres y trabajando de repartidor. Sigue el tutorial de arriba para aprender a jugar. Tu meta: llegar a millonario.',
          en: "You start with $0, living at your parents' and working as a delivery person. Follow the tutorial at the top to learn. Your goal: become a millionaire.",
        } });
        break;
      }
    }
    saveGame(s);
    render();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveGame(s);
  });

  // ---------- Capa de interfaz ----------
  function render() {
    scene.setDemo(!inGame());
    setMusicMode(inGame() ? 'game' : 'title');
    const html = !inGame()
      ? `<div class="hudlayer">${titleView()}${panelView()}${ui.settings ? settingsView() : ''}${notesView()}</div>`
      : `<div class="hudlayer">${creating() ? creator() : hud() + tutorialCard() + actionArea() + (pcOpen() ? pc() : '')}${pcOpen() ? "" : ticker()}${phoneTab()}${notesView()}${ui.epic?.kind === 'rain' ? epicView() : ''}${ui.pause ? pauseView() : ''}${overlays()}</div>`;
    morphdom(layer, html);
    joyEl.style.visibility = !inGame() || ui.pause || creating() || pcOpen() || ui.phone || ui.menu || ui.game || s.event || s.crisis || s.autopilot || (s.activity && s.activity.kind !== 'pc') ? 'hidden' : '';
  }

  const TUTORIAL_DONE: ((s: GameState) => boolean)[] = [
    (s) => s.stats.moved,
    (s) => s.shifts >= 1,
    (s) => s.stats.meals >= 1,
    (s) => s.stats.pcUses >= 1,
    (s) => !!s.studying || s.courses.includes('finance'),
    (s) => s.courses.includes('finance'),
    (s) => Object.keys(s.holdings).length > 0,
    (s) => s.stats.sleeps >= 1,
  ];

  function updateTutorial() {
    if (scene.moving()) s.stats.moved = true;
    while (s.tutorial >= 0 && s.tutorial < TUTORIAL.length && TUTORIAL_DONE[s.tutorial](s)) s.tutorial++;
    if (s.tutorial >= TUTORIAL.length) {
      s.tutorial = -1;
      s.inbox.push({ kind: 'good', title: { es: '¡Tutorial completo!', en: 'Tutorial complete!' }, text: {
        es: 'Ya sabes lo básico. Ahora junta dinero, mejora tu casa y desbloquea nuevas inversiones. Meta: tu primer millón.',
        en: 'You know the basics. Now make money, upgrade your home and unlock new investments. Goal: your first million.',
      } });
    }
  }

  function tutorialCard() {
    if (s.tutorial < 0 || pcOpen() && s.tutorial !== 4 && s.tutorial !== 6) return '';
    return `<div class="tut ${pcOpen() ? 'inpc' : ''}"><div class="row between"><span class="eyebrow">Tutorial ${s.tutorial + 1}/${TUTORIAL.length}</span>
      <button class="link small" data-act="skipTut">${es() ? 'Saltar' : 'Skip'}</button></div>
      <p>${esc(TUTORIAL[s.tutorial][L()])}</p></div>`;
  }

  function clock() {
    const mm = clockMinutes(s);
    const h = Math.floor(mm / 60), mi = mm % 60;
    return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
  }

  function needRing(icon: string, label: string, v: number, cls: string) {
    const pct = Math.max(0, Math.min(100, v));
    return `<div class="ring ${cls} ${pct < 25 ? 'low' : ''}" title="${label}: ${pct.toFixed(0)}%" role="meter" aria-label="${label}" aria-valuenow="${pct.toFixed(0)}" aria-valuemin="0" aria-valuemax="100">
      <svg viewBox="0 0 36 36" aria-hidden="true"><circle class="bg" cx="18" cy="18" r="15"/><circle class="fg" cx="18" cy="18" r="15" pathLength="100" stroke-dasharray="${pct.toFixed(1)} 100"/></svg>
      <span>${icon}</span><small>${label}</small></div>`;
  }

  function wallet() {
    const inv = s.savings + portfolioValue(s);
    const nw = netWorth(s);
    const floats = ui.floats.map((f) => `<em id="fl${f.id}" class="float ${f.amount >= 0 ? 'pos' : 'neg'}">${f.amount >= 0 ? '+' : '−'}${m(Math.abs(f.amount), 0)}</em>`).join('');
    const pop = ui.wallet ? `<div class="walletpop" data-act="wallet">
      <div class="kv"><span>💵 ${es() ? 'Efectivo' : 'Cash'}</span><b>${m(s.cash)}</b></div>
      <p>${es() ? 'Dinero en tu bolsillo. Con esto pagas comida, gastos y muebles, y compras acciones.' : 'Money in your pocket. You pay food, bills and furniture and buy stocks with it.'}</p>
      <div class="kv"><span>📈 ${es() ? 'Invertido' : 'Invested'}</span><b>${m(inv)}</b></div>
      <p>${es() ? `Banco ${m(s.savings, 0)} + acciones y otros ${m(portfolioValue(s), 0)}. Crece solo, pero para gastarlo primero lo sacas del banco o vendes.` : `Bank ${m(s.savings, 0)} + stocks and others ${m(portfolioValue(s), 0)}. It grows by itself, but you must withdraw or sell to spend it.`}</p>
      ${homeValue(s) ? `<div class="kv"><span>🏠 ${es() ? 'Tu casa' : 'Your home'}</span><b>${m(homeValue(s))}</b></div><p>${es() ? 'Lo que te darían si la vendes.' : 'What you would get if you sold it.'}</p>` : ''}
      ${s.debt > 0 ? `<div class="kv"><span>💳 ${es() ? 'Deuda' : 'Debt'}</span><b class="neg">−${m(s.debt)}</b></div>` : ''}
      <div class="kv tot"><span>💎 ${es() ? 'Patrimonio' : 'Net worth'}</span><b>${m(nw)}</b></div>
      <p>${es() ? 'Efectivo + invertido + tu casa − deudas. Es tu riqueza total: cuenta para tus metas y para llegar al millón.' : 'Cash + invested + your home − debts. Your total wealth: it counts for your goals and the million.'}</p>
      <p class="muted small">${es() ? 'Toca para cerrar' : 'Tap to close'}</p>
    </div>` : '';
    return `<div class="wallet" role="button" tabindex="0" data-act="wallet" aria-expanded="${ui.wallet}" aria-label="${es() ? 'Ver tu dinero' : 'See your money'}">
      <div class="wchip cash"><span>💵 ${es() ? 'Efectivo' : 'Cash'}</span><b>${m(s.cash, 0)}</b>${floats}</div>
      <div class="wchip inv"><span>📈 ${es() ? 'Invertido' : 'Invested'}</span><b>${m(inv, 0)}</b></div>
      <div class="wchip nw"><span>💎 ${es() ? 'Patrimonio' : 'Net worth'}</span><b>${m(nw, 0)}</b></div>
      <div class="wspark" title="${es() ? 'Tu patrimonio en los últimos 14 días' : 'Your net worth over the last 14 days'}">${sparkline([...s.netHistory.slice(-13), nw], 44, 22)}</div>
      <div class="wq" aria-hidden="true">?</div>
    </div>${pop}`;
  }

  // ---------- Progreso: nivel, maletines, racha, avisos de meta cerca ----------
  let streakChecked = false;
  let prevTier = -1;
  const nudged = new Set<string>();
  let lastNudge = 0;

  function localDay(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function progressTick() {
    const now = performance.now();
    if (!streakChecked && !s.gameOver) {
      streakChecked = true;
      const today = localDay();
      if (meta.lastDay !== today) {
        const y = new Date();
        y.setDate(y.getDate() - 1);
        meta.streak = meta.lastDay === localDay(y) ? meta.streak + 1 : 1;
        meta.lastDay = today;
        const r = streakReward(meta.streak);
        s.cash += r.cash;
        if (r.gold) s.cases.gold++;
        if (r.case) s.cases.normal++;
        ui.streakShow = { streak: meta.streak, ...r };
        saveMeta(meta);
        saveGame(s);
      }
    }
    const nw = netWorth(s);
    const tier = viewTier(nw);
    if (prevTier >= 0 && tier > prevTier) {
      pushNote(`🪟 ${es() ? '¡Tu vida mejora! Ahora tu ventana da a' : 'Life is getting better! Your window now looks at'} ${VIEW_NAMES[tier][L()]}.`, 'good', undefined, 6000);
      sfx('success');
    }
    if (prevTier < 0 || tier > prevTier) prevTier = tier;
    // Aviso cuando una meta del capítulo está por cumplirse.
    const ch = CHAPTERS[s.chapter];
    if (ch && s.tutorial < 0 && now - lastNudge > 4000) {
      ch.goals.forEach((g, i) => {
        const key = `${s.chapter}:${i}`;
        if (nudged.has(key)) return;
        const [a, b] = g.progress(s, nw);
        if (a >= b) { nudged.add(key); return; }
        if (b > 1 && a / b >= 0.8) {
          nudged.add(key);
          lastNudge = now;
          pushNote(`🔥 ${es() ? '¡Casi! Te falta poco' : 'Almost there'}: ${g.text[L()]}`, 'good', undefined, 5500);
        }
      });
    }
  }

  function whoBox(nw: number) {
    const need = xpNeeded(s.level);
    const pct = Math.min(100, (s.xp / need) * 100);
    const cases = s.cases.gold + s.cases.normal;
    return `<div class="who" title="${es() ? `Experiencia: ${s.xp}/${need}` : `XP: ${s.xp}/${need}`}">
        <div class="whotop"><span class="lvl">${es() ? 'Nv' : 'Lv'} ${s.level}</span><b>${esc(s.avatar.name)}</b>
        ${cases ? `<button class="casebtn ${s.cases.gold ? 'gold' : ''}" data-act="caseOpen" data-arg="${s.cases.gold ? 'gold' : 'normal'}" aria-label="${es() ? 'Abrir maletín' : 'Open briefcase'}">💼<i>${cases}</i></button>` : ''}</div>
        <div class="xpbar"><i style="width:${pct.toFixed(1)}%"></i></div>
        <span>${esc(STAGES[stageIndex(nw)].name[L()])}</span>
      </div>`;
  }

  function confetti(n = 28) {
    const colors = ['#22c55e', '#f5b942', '#3b82f6', '#ec4899', '#a78bfa', '#f97316'];
    return `<div class="confetti" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${colors[i % colors.length]};animation-delay:${((i * 13) % 10) / 10}s;animation-duration:${1.8 + ((i * 7) % 10) / 10}s"></i>`).join('')}</div>`;
  }

  function rewardText(r: CaseReward) {
    switch (r.kind) {
      case 'cash': return { icon: '💵', text: `+${m(r.amount, 0)}` };
      case 'xp': return { icon: '⭐', text: `+${r.amount} ${es() ? 'de experiencia' : 'XP'}` };
      case 'cloth': return { icon: '👕', text: `${es() ? 'Ropa nueva' : 'New clothes'}: ${r.name[L()]}` };
      case 'deco': return { icon: '🪴', text: `${es() ? 'Decoración' : 'Decor'}: ${r.name[L()]}` };
    }
  }

  function progressOverlay() {
    if (creating() || !inGame()) return '';
    if (ui.caseOpen) {
      const c = ui.caseOpen;
      const r = c.reward ? rewardText(c.reward) : null;
      return `<div class="overlay" data-act="caseClose"><div class="modal casebox ${c.gold ? 'gold' : ''}" role="dialog" aria-modal="true" data-act="noop">
        ${r ? confetti(22) : ''}
        <div class="eyebrow">${c.gold ? (es() ? 'Maletín dorado' : 'Golden briefcase') : (es() ? 'Maletín de premio' : 'Prize briefcase')}</div>
        <div class="bigcase ${r ? 'opened' : 'shake'}">${r ? r.icon : '💼'}</div>
        ${r ? `<h2>${esc(r.text)}</h2><button class="btn" data-act="caseClose">${es() ? '¡Genial!' : 'Awesome!'}</button>
          ${s.cases.gold + s.cases.normal ? `<button class="btn ghost" data-act="caseNext">${es() ? `Abrir otro (${s.cases.gold + s.cases.normal})` : `Open another (${s.cases.gold + s.cases.normal})`}</button>` : ''}`
          : `<h2>${es() ? 'Abriendo…' : 'Opening…'}</h2>`}
      </div></div>`;
    }
    if (ui.modal || s.event || s.crisis) return '';
    if (ui.streakShow) {
      const st = ui.streakShow;
      const d = ((st.streak - 1) % 7) + 1;
      const days = Array.from({ length: 7 }, (_, i) => {
        const r = streakReward(i + 1);
        const label = r.gold ? '🏆' : r.case ? '💼' : `$${r.cash}`;
        return `<li class="${i + 1 < d ? 'got' : i + 1 === d ? 'now' : ''}"><small>${es() ? 'Día' : 'Day'} ${i + 1}</small><b>${label}</b></li>`;
      }).join('');
      const prize = [st.cash ? `+${m(st.cash, 0)}` : '', st.case ? (es() ? 'un maletín' : 'a briefcase') : '', st.gold ? (es() ? 'un maletín dorado' : 'a golden briefcase') : ''].filter(Boolean).join(es() ? ' y ' : ' and ');
      return `<div class="overlay"><div class="modal good streakbox" role="dialog" aria-modal="true">
        <div class="eyebrow">${es() ? 'Racha diaria' : 'Daily streak'}</div>
        <h2>🔥 ${st.streak} ${es() ? (st.streak === 1 ? 'día jugando' : 'días seguidos') : (st.streak === 1 ? 'day played' : 'days in a row')}</h2>
        <ul class="streak">${days}</ul>
        <p>${es() ? `Premio de hoy: ${prize}. Vuelve mañana para el siguiente. Si faltas un día, la racha empieza de nuevo.` : `Today's prize: ${prize}. Come back tomorrow for the next one. Miss a day and the streak restarts.`}</p>
        <button class="btn" data-act="streakOk">${es() ? '¡A jugar!' : "Let's play!"}</button>
      </div></div>`;
    }
    const lu = s.levelUps[0];
    if (lu) {
      const perks = [`💵 +${m(lu.cash, 0)}`, `📈 ${es() ? `Sueldo +${Math.min(30, lu.level - 1)}% por tu experiencia` : `Pay +${Math.min(30, lu.level - 1)}% from experience`}`];
      if (lu.case) perks.push(`💼 ${es() ? 'Un maletín de premio' : 'A prize briefcase'}`);
      if (lu.gold) perks.push(`🏆 ${es() ? 'Un maletín dorado' : 'A golden briefcase'}`);
      return `<div class="overlay"><div class="modal good levelbox" role="dialog" aria-modal="true">
        ${confetti()}
        <div class="eyebrow">${es() ? '¡Subiste de nivel!' : 'Level up!'}</div>
        <div class="lvlbig">${lu.level}</div>
        <h2>${es() ? `¡Nivel ${lu.level}!` : `Level ${lu.level}!`}</h2>
        <ul class="perks">${perks.map((p) => `<li>${p}</li>`).join('')}</ul>
        <button class="btn" data-act="levelOk">${es() ? '¡Genial!' : 'Awesome!'}</button>
      </div></div>`;
    }
    return '';
  }

  function firmView() {
    const f = s.firm;
    if (!f) {
      const r = canFoundFirm(s);
      return `<section class="grid"><div class="card wide firmhero">
        <h2>🏢 ${es() ? 'Tu propia firma de corredores' : 'Your own brokerage firm'}</h2>
        <p>${es() ? 'Contrata corredores que llaman a clientes y venden acciones por ti. Cada viernes te llevas las comisiones, menos sus sueldos y el alquiler de la oficina. Cuando la bolsa está en euforia ganan mucho más; en pánico, casi nada.' : 'Hire brokers who call clients and sell stocks for you. Every Friday you keep the commissions, minus their salaries and office rent. In a boom they make much more; in a panic, almost nothing.'}</p>
        <div class="kv"><span>${es() ? 'Para fundarla' : 'To found it'}</span><b>${m(FIRM_COST, 0)}</b></div>
        <p class="muted small">${es() ? 'Requisito: trabajar como corredor de bolsa o tener la licencia de corredor (curso).' : 'Requirement: work as a stockbroker or hold the broker license (course).'}</p>
        <button class="btn" data-act="firmFound" ${r.ok ? '' : 'disabled'}>🔔 ${es() ? 'Fundar mi firma' : 'Found my firm'}</button>
        ${r.ok ? '' : `<p class="muted small">${esc(r.reason[L()])}</p>`}
      </div></section>`;
    }
    const off = OFFICES[f.office];
    const next = OFFICES[f.office + 1];
    const wk = firmWeekly(s);
    const desks = Array.from({ length: off.max }, (_, i) => `<i class="${i < f.brokers ? 'on' : ''}">${i < f.brokers ? '🧑‍💼' : '🪑'}</i>`).join('');
    const sus = Math.min(100, Math.round(s.suspicion));
    return `<section class="grid">
      <div class="card wide">
        <h2>🏢 ${esc(s.avatar.name)} & ${es() ? 'Asociados' : 'Partners'}</h2>
        <div class="office o${f.office}"><div class="olabel">${esc(off.name[L()])}</div><div class="desks">${desks}</div></div>
        <div class="kv"><span>${es() ? 'Corredores' : 'Brokers'}</span><b>${f.brokers} / ${off.max}</b></div>
        <div class="kv"><span>${es() ? 'Ánimo de la firma' : 'Firm morale'}</span><b>${Math.round(f.morale * 100)}%</b></div>
        <div class="kv"><span>${es() ? 'Ganancia esperada esta semana' : 'Expected profit this week'}</span><b class="${wk.profit >= 0 ? 'pos' : 'neg'}">${m(wk.profit, 0)}</b></div>
        <p class="muted small">${es() ? `Comisiones ${m(wk.revenue, 0)} − sueldos ${m(wk.salaries, 0)} − alquiler ${m(wk.rent, 0)}. Se cobra el viernes.` : `Commissions ${m(wk.revenue, 0)} − salaries ${m(wk.salaries, 0)} − rent ${m(wk.rent, 0)}. Paid on Friday.`}</p>
        <div class="kv"><span>${es() ? 'Semana pasada' : 'Last week'}</span><b>${m(f.lastProfit, 0)}</b></div>
        <div class="kv"><span>${es() ? 'Total ganado' : 'Total earned'}</span><b>${m(f.totalProfit, 0)}</b></div>
      </div>
      <div class="card">
        <h2>${es() ? 'Hacer crecer la firma' : 'Grow the firm'}</h2>
        <button class="mbtn" data-act="firmHire" ${f.brokers >= off.max ? 'disabled' : ''}><b>🧑‍💼 ${es() ? 'Contratar corredor' : 'Hire a broker'} · ${m(hireCost(s), 0)}</b><span>${es() ? `Sueldo ${m(BROKER_SALARY, 0)} por semana. Vende unos ${m(480, 0)} por semana en un mercado normal.` : `Salary ${m(BROKER_SALARY, 0)} a week. Sells about ${m(480, 0)} a week in a normal market.`}</span></button>
        ${next ? `<button class="mbtn" data-act="firmOffice"><b>🏙️ ${es() ? 'Mudarse a' : 'Move to'}: ${esc(next.name[L()])} · ${m(next.price, 0)}</b><span>${es() ? `Hasta ${next.max} corredores. Alquiler ${m(next.rent, 0)} por semana. Da fama.` : `Up to ${next.max} brokers. Rent ${m(next.rent, 0)} a week. Gives fame.`}</span></button>` : ''}
        <button class="mbtn ${canSpeech(s) ? '' : 'off'}" data-act="firmSpeech"><b>🎤 ${es() ? 'Dar un discurso' : 'Give a speech'}</b><span>${canSpeech(s) ? (es() ? 'Minijuego: motiva a tus corredores para que vendan más esta semana.' : 'Minigame: pump up your brokers to sell more this week.') : (es() ? 'Ya diste el discurso de esta semana.' : 'You already gave this week\'s speech.')}</span></button>
      </div>
      <div class="card shady">
        <h2>🕶️ ${es() ? 'Zona turbia' : 'Shady zone'}</h2>
        <p class="muted small">${es() ? 'Es ilegal. Ganas rápido, pero sube tu sospecha. Si llega a 100%, te investigan: multa enorme, pierdes fama y corredores.' : 'It is illegal. Quick money, but your suspicion rises. At 100% you get investigated: huge fine, lost fame and brokers.'}</p>
        <div class="kv"><span>🚨 ${es() ? 'Sospecha' : 'Suspicion'}</span><b class="${sus >= 60 ? 'neg' : ''}">${sus}%</b></div>
        <div class="bar sus"><i style="width:${sus}%"></i></div>
        <button class="mbtn" data-act="firmPump"><b>📢 ${es() ? 'Inflar una acción basura' : 'Pump a junk stock'}</b><span>${es() ? 'Tus corredores convencen a clientes de comprar una empresa que no vale nada. +sospecha' : 'Your brokers talk clients into a worthless company. +suspicion'}</span></button>
      </div>
    </section>`;
  }

  function luxView() {
    const pc = partyCost(s);
    const wk = Math.floor(s.day / 7);
    return `<section class="grid">
      <div class="card wide">
        <h2>⭐ ${es() ? 'Tu fama' : 'Your fame'}: ${Math.round(s.fame)}</h2>
        <p class="muted small">${es() ? 'Los lujos y las fiestas te dan fama. La fama trae contactos cada semana y más clientes para tu firma. Pero un lujo no es inversión: no suma a tu patrimonio y algunos cuestan mantenimiento cada viernes.' : 'Luxuries and parties give fame. Fame brings weekly contacts and more clients for your firm. But a luxury is not an investment: it does not add to net worth and some cost upkeep every Friday.'}</p>
      </div>
      <div class="card">
        <h2>🎉 ${es() ? 'Fiesta en tu casa' : 'House party'}</h2>
        <p class="muted small">${es() ? '+fama, +4 contactos, +mucho ánimo, cansa. Una por semana. Más lujos = fiesta más cara (y mejor).' : '+fame, +4 contacts, +lots of mood, tiring. Once a week. More luxuries = pricier (and better) party.'}</p>
        <button class="btn" data-act="party" ${s.partyWeek === wk || s.cash < pc ? 'disabled' : ''}>${s.partyWeek === wk ? (es() ? 'Ya hiciste la de esta semana' : 'Done this week') : `${es() ? 'Hacer fiesta' : 'Throw party'} · ${m(pc, 0)}`}</button>
      </div>
      ${LUXURY.map((l) => {
        const own = s.luxury.includes(l.id);
        const lock = s.level < l.minLevel;
        return `<div class="card lux ${own ? 'own' : ''}"><div class="luxic">${l.icon}</div><h2>${esc(l.name[L()])}</h2><p class="muted small">${esc(l.desc[L()])}</p>
          <div class="kv"><span>⭐ ${es() ? 'Fama' : 'Fame'}</span><b>+${l.fame}</b></div>
          <div class="kv"><span>🔧 ${es() ? 'Mantenimiento' : 'Upkeep'}</span><b>${l.upkeep ? `${m(l.upkeep, 0)}/${es() ? 'sem' : 'wk'}` : (es() ? 'Nada' : 'None')}</b></div>
          ${own ? `<span class="pill">${es() ? '¡Es tuyo!' : 'Yours!'}</span>` : lock ? `<span class="muted small">🔒 ${es() ? `Desde nivel ${l.minLevel}` : `From level ${l.minLevel}`} · ${m(l.price, 0)}</span>` : `<button class="btn sm" data-act="lux" data-arg="${l.id}" ${s.cash < l.price ? 'disabled' : ''}>${m(l.price, 0)}</button>`}
        </div>`;
      }).join('')}
    </section>`;
  }

  function epicView() {
    if (!ui.epic || performance.now() > ui.epic.until) return '';
    const e = ui.epic;
    if (e.kind === 'rain') {
      return `<div class="moneyrain" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 41) % 100}%;animation-delay:${((i * 17) % 12) / 10}s;animation-duration:${1.6 + ((i * 7) % 8) / 10}s">💵</i>`).join('')}<div class="raintext">${esc(e.text)}</div></div>`;
    }
    return `<div class="overlay" data-act="epicOk"><div class="modal good bellbox" role="dialog" aria-modal="true">${confetti(30)}
      <div class="bell">🔔</div><h2>${esc(e.text)}</h2><p>${esc(e.sub ?? '')}</p>
      <button class="btn" data-act="epicOk">${es() ? '¡Vamos!' : "Let's go!"}</button></div></div>`;
  }

  function hud() {
    const nw = netWorth(s);
    const speeds: Speed[] = [0, 1, 2, 4];
    const day = Math.floor(s.day) + 1;
    const canSkip = s.tutorial < 0 && !s.autopilot;
    return `<header class="hud">
      <div class="hrow">
        ${whoBox(nw)}
        ${wallet()}
        <div class="clock"><b>${clock()}</b><span>${esc(WEEKDAYS[weekday(s)][L()])} · ${tx('day')} ${day}</span></div>
        <div class="controls">
          ${speeds.map((sp) => `<button class="spd ${s.settings.speed === sp ? 'on' : ''}" data-act="speed" data-arg="${sp}" aria-label="${sp === 0 ? tx('pause') : 'x' + sp}">${sp === 0 ? '❚❚' : 'x' + sp}</button>`).join('')}
          ${canSkip ? `<button class="spd skipbtn ${ui.skip ? 'on' : ''}" data-act="skip" aria-expanded="${ui.skip}" title="${es() ? 'Adelantar tiempo' : 'Skip ahead'}" aria-label="${es() ? 'Adelantar tiempo' : 'Skip ahead'}">⏩</button>` : ''}
          <button class="gear" data-act="pause" aria-label="${es() ? 'Menú' : 'Menu'}">☰</button>
        </div>
        ${ui.skip && canSkip ? `<div class="skippop">
          <button class="mbtn" data-act="auto" data-arg="day"><b>⏩ ${es() ? 'Hasta mañana' : 'Until tomorrow'}</b><span>${es() ? 'Tu personaje come, duerme y trabaja solo (cobra 80% del turno).' : 'Your character eats, sleeps and works alone (80% of shift pay).'}</span></button>
          <button class="mbtn" data-act="auto" data-arg="week"><b>⏭ ${es() ? 'Hasta el finde' : 'To the weekend'}</b><span>${es() ? 'Se detiene si pasa algo importante.' : 'Stops if something important happens.'}</span></button>
        </div>` : ''}
      </div>
      <div class="hrow2">
        <div class="rings">
          ${needRing('🍔', es() ? 'Hambre' : 'Hunger', s.needs.hunger, 'h')}
          ${needRing('⚡', es() ? 'Energía' : 'Energy', s.needs.energy, 'e')}
          ${needRing('😊', es() ? 'Ánimo' : 'Mood', s.needs.fun, 'f')}
          ${needRing('❤️', es() ? 'Salud' : 'Health', s.needs.health, 'v')}
        </div>
        ${goalStrip(nw)}
      </div>
      ${s.suspicion >= 1 ? `<div class="susline ${s.suspicion >= 60 ? 'warn' : ''}">🚨 ${es() ? 'Sospecha' : 'Suspicion'} ${Math.min(100, Math.round(s.suspicion))}%</div>` : ''}
      ${s.debt > 0 ? `<div class="debtline ${s.debt > 500 ? 'warn' : ''}">${es() ? 'Deuda' : 'Debt'}: ${m(s.debt, 0)} / ${m(1000, 0)}</div>` : ''}
      ${s.settings.speed === 0 && !(s.activity && s.activity.kind !== 'pc') ? `<button class="pausetag" data-act="speed" data-arg="1">❚❚ ${es() ? 'En pausa · toca para seguir' : 'Paused · tap to resume'}</button>` : ''}
    </header>`;
  }

  /** Capítulo y misión del día en una sola franja que se abre al tocarla. */
  function goalStrip(nw: number) {
    if (s.tutorial >= 0) return '';
    const total = CHAPTERS.length;
    const ms = s.mission;
    const def = ms ? MISSION_BY_ID[ms.id] : null;
    const reward = def ? `+$${def.reward}${def.contacts ? (es() ? ` y +${def.contacts} contacto` : ` and +${def.contacts} contact`) : ''}` : '';
    const missionPart = ms && def ? `<span class="spart mis ${ms.done ? 'done' : ''}">${ms.done ? '✓' : '🎯'} ${esc(def.text[L()])}</span>` : '';
    if (s.chapter >= total) {
      return `<div class="strip won"><div class="stripline"><span class="spart">🏆 ${es() ? '¡Millonario! Modo libre' : 'Millionaire! Free play'}</span>${missionPart}</div></div>`;
    }
    const ch = CHAPTERS[s.chapter];
    const done = ch.goals.filter((g) => goalDone(g, s, nw)).length;
    const segs = Array.from({ length: total }, (_, i) => `<i class="${i < s.chapter ? 'on' : i === s.chapter ? 'cur' : ''}"></i>`).join('');
    const open = ui.goals ? `<div class="stripbody">
      <div class="segs">${segs}</div>
      <p class="story">${esc(ch.story[L()])}</p>
      <ul class="goals">${ch.goals.map((g) => {
        const [a, b] = g.progress(s, nw);
        const ok = a >= b;
        const pct = Math.max(0, Math.min(100, (a / b) * 100));
        const nums = b > 1 ? `<span class="muted">${b >= 1000 ? m(Math.max(0, a), 0) + ' / ' + m(b, 0) : `${Math.max(0, Math.min(a, b))}/${b}`}</span>` : '';
        return `<li class="${ok ? 'ok' : ''}"><span>${ok ? '✓' : '○'}</span><div><div class="row between"><span>${esc(g.text[L()])}</span>${nums}</div><div class="gbar"><i style="width:${pct}%"></i></div></div></li>`;
      }).join('')}<li class="reward">🎁 ${es() ? 'Premio del capítulo' : 'Chapter reward'}: ${esc(ch.rewardText[L()])}</li></ul>
      ${ms && def ? `<div class="mission ${ms.done ? 'done' : ''}"><span>${ms.done ? '✓' : '🎯'}</span><span>${es() ? 'Misión de hoy' : "Today's mission"}: ${esc(def.text[L()])}</span><b>${ms.done ? (es() ? 'Lista' : 'Done') : reward}</b></div>` : ''}
    </div>` : '';
    return `<div class="strip ${ui.goals ? 'open' : ''}" role="button" tabindex="0" data-act="goals" aria-expanded="${ui.goals}">
      <div class="stripline"><span class="spart ch">📖 ${es() ? 'Cap.' : 'Ch.'} ${s.chapter + 1}/${total} · ${esc(ch.title[L()])} <em>${done}/3</em></span>${missionPart}<span class="caret">${ui.goals ? '▴' : '▾'}</span></div>
      ${open}</div>`;
  }

  const ACT_LABEL: Record<ActivityKind, { es: string; en: string }> = {
    sleep: { es: 'Dormir hasta las 7:00', en: 'Sleep until 7:00' },
    nap: { es: 'Siesta', en: 'Nap' },
    coffee: { es: `Tomar café ($${COFFEE_PRICE})`, en: `Have coffee ($${COFFEE_PRICE})` },
    eat: { es: 'Comer', en: 'Eat' },
    tv: { es: 'Ver TV (1 hora)', en: 'Watch TV (1 hour)' },
    work: { es: 'Trabajar con minijuego', en: 'Work with minigame' },
    study: { es: 'Estudiar (2 horas)', en: 'Study (2 hours)' },
    pc: { es: 'Usar la PC', en: 'Use the PC' },
    out: { es: 'Salir', en: 'Go out' },
    hospital: { es: 'Hospital', en: 'Hospital' },
    shower: { es: 'Ducharte', en: 'Take a shower' },
    relax: { es: 'Descansar en el balcón (1 hora)', en: 'Relax on the balcony (1 hour)' },
    gym: { es: 'Hacer ejercicio (1 hora)', en: 'Work out (1 hour)' },
  };
  const OBJ_NAME: Record<ObjId, { es: string; en: string }> = {
    bed: { es: 'Cama', en: 'Bed' }, kitchen: { es: 'Cocina', en: 'Kitchen' }, sofa: { es: 'Sala', en: 'Living room' },
    desk: { es: 'Escritorio', en: 'Desk' }, door: { es: 'Puerta', en: 'Door' },
    shower: { es: 'Baño', en: 'Bathroom' }, balcony: { es: 'Balcón', en: 'Balcony' }, gym: { es: 'Gimnasio', en: 'Gym' }, office: { es: 'Oficina', en: 'Office' },
  };

  function actionArea() {
    const a = s.activity;
    if (a && a.kind !== 'pc') {
      const prog = 1 - a.ticksLeft / a.total;
      const label = activityDef(s, a.kind).label[L()];
      const extra = a.kind === 'work' ? ` · ${esc(JOB_BY_ID[s.jobId].name[L()])}` : a.kind === 'study' && s.studying ? ` · ${esc(COURSE_BY_ID[s.studying.id].name[L()])}` : '';
      if (s.settings.speed === 0) {
        return `<div class="actbar paused"><div><b>❚❚ ${es() ? 'Juego en pausa' : 'Game paused'}</b><span class="muted small">${label}</span></div>
          <button class="btn sm" data-act="speed" data-arg="1">▶ ${es() ? 'Seguir' : 'Resume'}</button></div>`;
      }
      return `<div class="actbar"><div><b>${label}…</b><span class="muted small">${extra}</span></div>
        <div class="bar"><i style="width:${(prog * 100).toFixed(0)}%"></i></div>
        ${s.autopilot ? `<button class="btn sm ghost" data-act="auto" data-arg="off">${es() ? 'Detener piloto' : 'Stop autopilot'}</button>` : a.kind === 'work' || a.kind === 'out' ? '' : `<button class="btn sm ghost" data-act="stopAct">${es() ? 'Parar' : 'Stop'}</button>`}</div>`;
    }
    if (ui.menu && !pcOpen()) {
      const id = ui.menu;
      if (id === 'door' && isWeekend(Math.floor(s.day))) return outingsMenu();
      return `<div class="menu"><div class="row between"><b>${OBJ_NAME[id][L()]}</b><button class="x" data-act="closeMenu" aria-label="${tx('close')}">×</button></div>
        ${OBJ_ACTIONS[id].map((k) => {
          let sub = '';
          if (k === 'work') sub = es() ? `Gana de ${m(shiftPay(s) * 0.6, 0)} a ${m(shiftPay(s) * 1.5, 0)} según lo hagas` : `Earn ${m(shiftPay(s) * 0.6, 0)} to ${m(shiftPay(s) * 1.5, 0)} depending on how you do`;
          if (k === 'coffee') sub = s.coffeeToday >= COFFEE_PER_DAY ? (es() ? 'Ya tomaste 3 hoy' : 'You had 3 today') : (es() ? `+Energía · ${COFFEE_PER_DAY - s.coffeeToday} de ${COFFEE_PER_DAY} hoy` : `+Energy · ${COFFEE_PER_DAY - s.coffeeToday} of ${COFFEE_PER_DAY} left today`);
          if (k === 'study') sub = s.studying ? `${esc(COURSE_BY_ID[s.studying.id].name[L()])} · ${s.studying.progress.toFixed(1)}/${courseHours(s.studying.id)} h` : (es() ? 'Inscríbete en un curso desde la PC' : 'Enroll in a course from the PC');
          if (k === 'shower') sub = es() ? '+ánimo, +un poco de salud' : '+mood, +a bit of health';
          if (k === 'relax') sub = es() ? '+ánimo, +energía' : '+mood, +energy';
          if (k === 'gym') sub = es() ? '+salud, cansa un poco' : '+health, a bit tiring';
          if (k === 'pc') sub = es() ? 'Bolsa, banco, trabajo, gastos y tienda' : 'Stocks, bank, work, expenses and shop';
          if (k === 'eat') sub = s.cash >= mealPrice(s) ? `-${m(mealPrice(s), 0)} · ${esc(EXPENSES.food.options.find((o) => o.id === s.expenses.food)!.name[L()])}` : (es() ? 'Sin dinero: comerás sobras' : 'No money: you will eat leftovers');
          if (k === 'sleep') sub = isNight(s) ? (es() ? 'Recupera toda tu energía' : 'Restore all your energy') : (es() ? 'Solo de noche (20:00 a 5:00)' : 'Night only (20:00 to 5:00)');
          const workOk = canStartWork(s);
          if (k === 'work' && !workOk.ok) sub = workOk.reason[L()];
          const off = (k === 'sleep' && !isNight(s)) || (k === 'coffee' && (s.coffeeToday >= COFFEE_PER_DAY || s.cash < COFFEE_PRICE)) || (k === 'work' && !workOk.ok);
          const act = k === 'work' ? 'workGame' : 'do';
          const btn = `<button class="mbtn ${off ? 'off' : ''}" data-act="${act}" data-arg="${k}"><b>${ACT_LABEL[k][L()]}</b>${sub ? `<span>${sub}</span>` : ''}</button>`;
          return k === 'work' && workOk.ok ? btn + `<button class="mbtn" data-act="workNormal"><b>${es() ? 'Turno normal' : 'Normal shift'}</b><span>+${m(shiftPay(s), 0)} · ${esc(JOB_BY_ID[s.jobId].name[L()])}</span></button>` : btn;
        }).join('')}
</div>`;
    }
    const near = scene.nearby();
    if (s.autopilot) return `<div class="hintbar"><span class="pill">${es() ? `Piloto automático hasta ${weekdayOf(s.autoUntil) === 5 && s.autoUntil - Math.floor(s.day) > 1 ? 'el sábado' : 'mañana'}` : `Autopilot until ${weekdayOf(s.autoUntil) === 5 && s.autoUntil - Math.floor(s.day) > 1 ? 'Saturday' : 'tomorrow'}`}</span><button class="btn sm ghost" data-act="auto" data-arg="off">${es() ? 'Detener' : 'Stop'}</button></div>`;
    return `<div class="hintbar">${near ? `<button class="btn use" data-act="interact">${es() ? 'Usar' : 'Use'}: ${OBJ_NAME[near][L()]} <kbd>E</kbd></button>` : `<span class="muted small">${es() ? 'Toca un mueble o camina con WASD / joystick' : 'Tap furniture or walk with WASD / joystick'}</span>`}</div>`;
  }

  function outingsMenu() {
    const sub = (o: (typeof OUTINGS)[number]) => {
      const bits: string[] = [];
      if (o.cost) bits.push(`-${m(o.cost, 0)}`);
      if (o.pay) bits.push(`+${m(o.pay, 0)}`);
      if (o.fun && o.fun > 0) bits.push(es() ? '+ánimo' : '+mood');
      if (o.contacts) bits.push(`+${o.contacts} ${es() ? (o.contacts === 1 ? 'contacto' : 'contactos') : (o.contacts === 1 ? 'contact' : 'contacts')}`);
      if (o.wellbeing && o.wellbeing > 0) bits.push(es() ? '+bienestar' : '+wellbeing');
      if (o.energy) bits.push(`${es() ? 'energía' : 'energy'} ${o.energy}`);
      bits.push(`${o.hours} h`);
      return bits.join(' · ');
    };
    const row = (o: (typeof OUTINGS)[number]) => {
      const r = canGoOut(s, o.id);
      return `<button class="mbtn ${r.ok ? '' : 'off'}" data-act="out" data-arg="${o.id}"><b>${esc(o.name[L()])}</b><span>${r.ok ? sub(o) : esc(r.reason[L()])}</span></button>`;
    };
    return `<div class="menu scroll"><div class="row between"><b>${es() ? 'Fin de semana' : 'Weekend'}</b><button class="x" data-act="closeMenu" aria-label="${tx('close')}">×</button></div>
      <span class="eyebrow">${es() ? 'Salidas' : 'Outings'}</span>${OUTINGS.filter((o) => !o.gig).map(row).join('')}
      <span class="eyebrow">${es() ? 'Cachuelos (pagan al toque)' : 'Side gigs (pay right away)'}</span>${OUTINGS.filter((o) => o.gig && !o.hidden).map(row).join('')}</div>`;
  }

  const APP_INFO: Record<Exclude<Tab, 'desk'>, { name: [string, string]; desc: [string, string] }> = {
    home: { name: ['Resumen', 'Summary'], desc: ['Tu progreso, tu semana y qué hacer ahora', 'Your progress, your week and what to do now'] },
    market: { name: ['Bolsa', 'Stocks'], desc: ['Compra y vende acciones', 'Buy and sell stocks'] },
    portfolio: { name: ['Cartera', 'Portfolio'], desc: ['Todo lo que tienes invertido', 'Everything you have invested'] },
    bank: { name: ['Banco', 'Bank'], desc: ['Ahorro seguro y deudas', 'Safe savings and debts'] },
    work: { name: ['Trabajo', 'Work'], desc: ['Cursos y mejores empleos', 'Courses and better jobs'] },
    expenses: { name: ['Gastos', 'Bills'], desc: ['Comida, transporte, ocio y seguro', 'Food, transport, fun and insurance'] },
    shop: { name: ['Tienda', 'Shop'], desc: ['Muebles, decoración y mudanzas', 'Furniture, decor and moving'] },
    firm: { name: ['Mi firma', 'My firm'], desc: ['Corredores que ganan dinero por ti', 'Brokers who make money for you'] },
    lux: { name: ['Lujos', 'Luxury'], desc: ['Autos, yates, fiestas y fama', 'Cars, yachts, parties and fame'] },
    clothes: { name: ['Ropa', 'Clothes'], desc: ['Prendas que te dan bonos', 'Clothes that give bonuses'] },
  };
  const appName = (k: Tab) => (k === 'desk' ? 'BullOS' : APP_INFO[k].name[es() ? 0 : 1]);

  function pc() {
    const apps = tabs() as Exclude<Tab, 'desk'>[];
    const taskbar = `<div class="taskbar">
      <button class="start ${ui.tab === 'desk' ? 'on' : ''}" data-act="tab" data-arg="desk" aria-label="${es() ? 'Escritorio' : 'Desktop'}">🐂 <b>BullOS</b></button>
      <div class="tbapps">${apps.map((k) => `<button class="tbapp ${ui.tab === k ? 'on' : ''}" data-act="tab" data-arg="${k}" title="${appName(k)}" aria-label="${appName(k)}"><span class="appic ic-${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg></span></button>`).join('')}</div>
      <span class="tclock">${clock()}</span>
      <button class="btn sm ghost shut" data-act="closePc">⏻ ${es() ? 'Apagar' : 'Shut down'}</button>
    </div>`;
    if (ui.tab === 'desk') {
      return `<div class="pc os" role="dialog" aria-label="PC">
        <div class="wallpaper">
          <div class="deskhead"><b>${es() ? 'Hola' : 'Hi'}, ${esc(s.avatar.name)}</b><span>${es() ? 'Toca una app para abrirla' : 'Tap an app to open it'}</span></div>
          <div class="icons">${apps.map((k) => `<button class="app" data-act="tab" data-arg="${k}">
            <span class="appic ic-${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg></span>
            <b>${appName(k)}</b><small>${APP_INFO[k].desc[es() ? 0 : 1]}</small></button>`).join('')}</div>
          <aside class="sticky"><b>📌 ${tx('nextStep')}</b><p>${esc(nextStep())}</p></aside>
        </div>
        ${taskbar}
      </div>`;
    }
    const back = ui.tab === 'market' && ui.stockId ? 'back' : 'tab';
    return `<div class="pc os" role="dialog" aria-label="${appName(ui.tab)}">
      <div class="wallpaper dim">
        <div class="win">
          <div class="wintitle">
            <button class="winback" data-act="${back}" data-arg="desk" aria-label="${es() ? 'Volver' : 'Back'}">←</button>
            <span class="appic sm ic-${ui.tab}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[ui.tab]}</svg></span>
            <b>${appName(ui.tab)}</b>
            <button class="x" data-act="tab" data-arg="desk" aria-label="${tx('close')}">×</button>
          </div>
          <main class="pcmain">${view()}</main>
        </div>
      </div>
      ${taskbar}
    </div>`;
  }

  function notesView() {
    if (!ui.notes.length) return '';
    return `<div class="notes" role="status" aria-live="polite">${ui.notes.map((n) => `<button id="nt${n.id}" class="note ${n.kind}" data-act="note" data-n="${n.id}">${esc(n.text)}</button>`).join('')}</div>`;
  }

  function phoneTab() {
    if (!inGame() || creating() || ui.phone || pcOpen() || ui.game) return '';
    const u = unreadMsgs(s);
    return `<button class="phonetab ${u ? 'has' : ''}" data-act="phone" aria-label="${es() ? 'Abrir celular (tecla C)' : 'Open phone (C key)'}">📱${u ? `<i>${u}</i>` : ''}<kbd>C</kbd></button>`;
  }

  function phoneMsgs() {
    const today = Math.floor(s.day);
    return s.phone.length ? `<ul class="msgs">${s.phone.map((msg) => {
      const w = WHO[msg.from];
      const o = msg.offer;
      let offer = '';
      if (o) {
        const expired = today > o.until;
        const label = o.kind === 'furn' ? (es() ? `Comprar ($${o.amount})` : `Buy ($${o.amount})`) : o.kind === 'gig' ? (es() ? 'Aceptar turno' : 'Take the shift') : (es() ? 'Aceptar trabajo' : 'Take the job');
        offer = o.done ? `<span class="pill">${es() ? 'Aceptado' : 'Accepted'}</span>` : expired ? `<span class="muted small">${es() ? 'Venció' : 'Expired'}</span>`
          : `<button class="btn sm" data-act="offer" data-n="${msg.id}">${label}</button><span class="muted small">${o.until === today ? (es() ? 'Solo hoy' : 'Today only') : (es() ? `Hasta el día ${o.until + 1}` : `Until day ${o.until + 1}`)}</span>`;
      }
      return `<li class="${msg.read ? '' : 'new'}"><span class="ava">${w[0]}</span><div><div class="row between"><b>${w[es() ? 1 : 2]}</b><span class="muted small">${tx('day')} ${msg.day + 1}</span></div>
        <p>${esc(msg.text[L()])}</p>${offer ? `<div class="btns">${offer}</div>` : ''}</div></li>`;
    }).join('')}</ul>` : `<p class="muted pad">${es() ? 'No tienes mensajes todavía.' : 'No messages yet.'}</p>`;
  }

  function phoneBank() {
    return `<div class="pbank">
      <div class="pcard"><span>💵 ${es() ? 'Efectivo' : 'Cash'}</span><b>${m(s.cash)}</b></div>
      <div class="pcard"><span>🏦 ${es() ? 'Ahorro (0% riesgo)' : 'Savings (0% risk)'}</span><b>${m(s.savings)}</b></div>
      ${s.debt > 0 ? `<div class="pcard bad"><span>💳 ${es() ? 'Deuda' : 'Debt'}</span><b>${m(s.debt)}</b></div>` : ''}
      <span class="eyebrow">${es() ? 'Guardar en el banco' : 'Put in the bank'}</span>
      <div class="btns"><button class="btn sm" data-act="deposit" data-n="50">${m(50, 0)}</button><button class="btn sm" data-act="deposit" data-n="200">${m(200, 0)}</button><button class="btn sm" data-act="deposit" data-n="-1">${tx('all')}</button></div>
      <span class="eyebrow">${es() ? 'Sacar del banco' : 'Take out'}</span>
      <div class="btns"><button class="btn sm ghost" data-act="withdraw" data-n="50">${m(50, 0)}</button><button class="btn sm ghost" data-act="withdraw" data-n="200">${m(200, 0)}</button><button class="btn sm ghost" data-act="withdraw" data-n="-1">${tx('all')}</button></div>
      ${s.debt > 0 ? `<button class="btn sm" data-act="paydebt">${tx('payDebt')}</button>` : ''}
      <p class="muted small">${es() ? 'Para acciones y más opciones usa la app Bolsa o Banco de tu PC.' : 'For stocks and more options use the Stocks or Bank app on your PC.'}</p>
    </div>`;
  }

  function phoneView() {
    const u = unreadMsgs(s);
    const appTitle = { home: '', msgs: es() ? 'Mensajes' : 'Messages', bank: es() ? 'Banco rápido' : 'Quick bank', news: es() ? 'Noticias' : 'News' }[ui.phoneApp];
    const battery = Math.max(5, Math.round(s.needs.energy));
    const body = ui.phoneApp === 'home'
      ? `<div class="phome">
          <div class="pclock"><b>${clock()}</b><span>${esc(WEEKDAYS[weekday(s)][L()])} · ${tx('day')} ${Math.floor(s.day) + 1}</span></div>
          <div class="papps">
            <button class="papp" data-act="phoneApp" data-arg="msgs"><span class="pic msg">💬${u ? `<i>${u}</i>` : ''}</span><small>${es() ? 'Mensajes' : 'Messages'}</small></button>
            <button class="papp" data-act="phoneApp" data-arg="bank"><span class="pic bank">🏦</span><small>${es() ? 'Banco' : 'Bank'}</small></button>
            <button class="papp" data-act="phoneApp" data-arg="news"><span class="pic news">📰</span><small>${es() ? 'Noticias' : 'News'}</small></button>
          </div>
          <p class="phint">${es() ? 'Tecla C o toca afuera para guardar el celular' : 'Press C or tap outside to put the phone away'}</p>
        </div>`
      : `<div class="pappbar"><button class="winback" data-act="phoneApp" data-arg="home" aria-label="${es() ? 'Volver' : 'Back'}">←</button><b>${appTitle}</b></div>
        <div class="pbody">${ui.phoneApp === 'msgs' ? phoneMsgs() : ui.phoneApp === 'bank' ? phoneBank() : newsList(12)}</div>`;
    return `<div class="overlay phoneov" data-act="phone"><div class="phone" role="dialog" aria-modal="true" aria-label="${es() ? 'Celular' : 'Phone'}" data-act="noop">
      <div class="pstatus"><span>${clock()}</span><i class="notch"></i><span>📶 ${battery}%🔋</span></div>
      <div class="pscreen">${body}</div>
      <button class="homebar" data-act="${ui.phoneApp === 'home' ? 'phone' : 'phoneApp'}" data-arg="home" aria-label="${es() ? 'Inicio' : 'Home'}"><i></i></button>
    </div></div>`;
  }

  function tabs(): Tab[] {
    return TABS.filter((k) => k !== 'desk' && ((k !== 'market' && k !== 'portfolio') || canInvest(s))
      && (k !== 'firm' || !!s.firm || ['analyst', 'broker'].includes(s.jobId) || s.courses.includes('license') || s.studying?.id === 'license')
      && (k !== 'lux' || s.level >= 3 || s.luxury.length > 0));
  }

  function view() {
    if (ui.tab !== 'desk' && !tabs().includes(ui.tab)) ui.tab = 'desk';
    switch (ui.tab) {
      case 'desk': return '';
      case 'home': return homeView();
      case 'market': return ui.stockId ? stockView(ui.stockId) : marketView();
      case 'portfolio': return portfolioView();
      case 'bank': return bankView();
      case 'work': return workView();
      case 'expenses': return expensesView();
      case 'shop': return shopView();
      case 'clothes': return clothesView();
      case 'firm': return firmView();
      case 'lux': return luxView();
    }
  }

  function homeCard() {
    const cur = s.expenses.housing;
    const idx = HOMES.findIndex((h) => h.id === cur);
    const opts = EXPENSES.housing.options;
    const sale = homeValue(s);
    return `<div class="card wide"><h2>${es() ? 'Tu casa' : 'Your home'}</h2>
      <p class="muted small">${es() ? 'Las casas se compran con un solo pago y son tuyas: no pagas alquiler y suman a tu patrimonio. Al mudarte vendes la anterior al 70% de su precio. Te llevas tus muebles.' : 'Homes are bought with one payment and are yours: no rent, and they add to your net worth. When you move you sell the old one at 70% of its price. Your furniture comes with you.'}</p>
      ${sale ? `<p class="small">${es() ? 'Tu casa actual vale' : 'Your current home is worth'} <b>${m(sale, 0)}</b></p>` : ''}
      <ul class="opts">${HOMES.map((h, i) => {
        if (i > idx + 1) return '';
        const o = opts.find((x) => x.id === h.id)!;
        const price = homePrice(s, h.id);
        const pay = price - sale;
        const places = h.places.map((pl) => PLACE_NAME[pl][L()]).join(' · ');
        const cost = price ? `${es() ? 'Precio' : 'Price'} ${m(price, 0)}${sale && i > idx ? ` · ${es() ? 'pagas' : 'you pay'} ${m(pay, 0)}` : ''}` : (es() ? 'Gratis' : 'Free');
        const short = pay > s.cash ? `<span class="muted small">${es() ? 'Te faltan' : 'You need'} ${m(pay - s.cash, 0)}</span>` : '';
        return `<li class="${h.id === cur ? 'cur' : ''}"><div><b>${esc(o.name[L()])}</b><span class="muted small">${cost} · ${h.w}×${h.h}${places ? ` · ${esc(places)}` : ''}</span><span class="muted small">${esc(o.note[L()])}</span>${h.id === cur ? '' : short}</div>
          ${h.id === cur ? `<span class="pill">${tx('current')}</span>` : `<button class="btn sm" data-act="move" data-arg="${h.id}" ${s.cash < pay ? 'disabled' : ''}>${i > idx ? (es() ? 'Comprar' : 'Buy') : (es() ? 'Volver' : 'Go back')}</button>`}</li>`;
      }).join('')}</ul></div>`;
  }

  function shopView() {
    return `<section class="grid">${homeCard()}
      ${FURNITURE_SLOTS.map((slot) => {
        const f = FURNITURE[slot];
        const lvl = s.furniture[slot];
        return `<div class="card"><h2>${esc(f.name[L()])}</h2><ul class="opts">${f.levels.map((l, i) => i < lvl || i > lvl + 1 ? '' : `<li class="${i === lvl ? 'cur' : i < lvl ? 'locked' : ''}">
          <div><b>${esc(l.name[L()])}</b><span class="muted small">${esc(l.note[L()])}</span></div>
          ${i === lvl ? `<span class="pill">${tx('current')}</span>` : i < lvl ? '' : i === lvl + 1 ? `<button class="btn sm" data-act="furn" data-arg="${slot}" ${s.cash < l.price ? 'disabled' : ''}>${m(l.price, 0)}</button>` : `<span class="muted small">${m(l.price, 0)}</span>`}
        </li>`).join('')}</ul></div>`;
      }).join('')}
      <div class="card"><h2>${es() ? 'Decoración' : 'Decor'}</h2><p class="muted small">${es() ? 'Cada decoración sube un poco tu ánimo.' : 'Each decor item lifts your mood a bit.'}</p>
        <ul class="opts">${DECO.map((d) => `<li class="${s.deco.includes(d.id) ? 'cur' : ''}"><div><b>${esc(d.name[L()])}</b></div>
          ${s.deco.includes(d.id) ? `<span class="pill">${es() ? 'Tuya' : 'Owned'}</span>` : `<button class="btn sm" data-act="deco" data-arg="${d.id}" ${s.cash < d.price ? 'disabled' : ''}>${m(d.price, 0)}</button>`}</li>`).join('')}</ul></div>
    </section>`;
  }

  function clothesView() {
    const wear = outfitEffect(s.avatar.outfit);
    const bonus = effectText(wear);
    return `<section class="grid">
      <div class="card wardrobe"><h2>${es() ? 'Tu ropa' : 'Your outfit'}</h2>
        <div class="crow"><canvas class="preview" width="160" height="200"></canvas>
        <div><p class="muted small">${es() ? 'Cada prenda te da un beneficio mientras la llevas puesta. Solo cuenta lo que tienes puesto.' : 'Each item gives a bonus while you wear it. Only what you are wearing counts.'}</p>
        <div class="kv"><span>${es() ? 'Beneficios ahora' : 'Current bonus'}</span></div><p class="bonus">${esc(bonus[L()])}</p></div></div>
      </div>
      ${CLOTH_SLOTS.map((sl) => `<div class="card"><h2>${esc(sl.name[L()])}</h2><ul class="opts">${CLOTHES.filter((c) => c.slot === sl.id).map((c) => {
        const own = s.wardrobe.includes(c.id);
        const on = s.avatar.outfit[c.slot] === c.id;
        const sw = `<i class="cdot" style="background:${c.color ?? (c.slot === 'top' ? SHIRTS[s.avatar.shirt] : c.slot === 'bottom' ? PANTS[s.avatar.pants] : '#334155')}"></i>`;
        const btn = on ? `<span class="pill">${es() ? 'Puesta' : 'Wearing'}</span>`
          : own ? `<button class="btn sm ghost" data-act="cloth" data-arg="${c.id}">${es() ? 'Ponerte' : 'Wear'}</button>`
          : `<button class="btn sm" data-act="cloth" data-arg="${c.id}" ${s.cash < c.price ? 'disabled' : ''}>${m(c.price, 0)}</button>`;
        return `<li class="${on ? 'cur' : ''}"><div><b>${sw}${esc(c.name[L()])}</b><span class="muted small">${esc(effectText(c.effect)[L()])}</span></div>${btn}</li>`;
      }).join('')}</ul></div>`).join('')}
    </section>`;
  }

  function creator() {
    const sw = (k: string, list: string[], cur: number) => `<div class="swatches">${list.map((c, i) => `<button class="sw ${i === cur ? 'on' : ''}" style="background:${c}" data-act="av" data-arg="${k}:${i}" aria-label="${k} ${i + 1}"></button>`).join('')}</div>`;
    const a = s.avatar;
    return `<div class="overlay"><div class="modal creator" role="dialog" aria-modal="true">
      <h2>${es() ? 'Crea a tu personaje' : 'Create your character'}</h2>
      <div class="crow"><canvas class="preview" width="160" height="200"></canvas>
      <div class="cfields">
        <label for="avname">${es() ? 'Nombre' : 'Name'}</label>
        <input id="avname" maxlength="16" autocomplete="off" value="${esc(ui.nameDraft)}" placeholder="${es() ? 'Tu nombre' : 'Your name'}">
        <span class="lbl">${es() ? '¿Dónde vives?' : 'Where do you live?'}</span>
        <div class="regions">${REGIONS.map((r) => `<button class="reg ${s.region === r.id ? 'on' : ''}" data-act="region" data-arg="${r.id}">
          <span class="rtop"><span class="ricon">${r.icon}</span><b>${esc(r.name[L()])}</b><span class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}</span></span>
          <span class="rpro">+ ${esc(r.pros[L()])}</span><span class="rcon">− ${esc(r.cons[L()])}</span></button>`).join('')}</div>
        <span class="lbl">${es() ? 'Cuerpo' : 'Body'}</span>
        <div class="btns seg">${(['m', 'f'] as const).map((b) => `<button class="btn sm ${a.body === b ? '' : 'ghost'}" data-act="av" data-arg="body:${b}">${b === 'm' ? (es() ? '👨 Hombre' : '👨 Male') : (es() ? '👩 Mujer' : '👩 Female')}</button>`).join('')}</div>
        <span class="lbl">${es() ? 'Piel' : 'Skin'}</span>${sw('skin', SKINS, a.skin)}
        <span class="lbl">${es() ? 'Pelo' : 'Hair'}</span>${sw('hair', HAIRS, a.hair)}
        <div class="btns">${HAIR_STYLES.map((h, i) => `<button class="btn sm ${i === a.hairStyle ? '' : 'ghost'}" data-act="av" data-arg="hairStyle:${i}">${esc(h[L()])}</button>`).join('')}</div>
        <span class="lbl">${es() ? 'Polo' : 'Shirt'}</span>${sw('shirt', SHIRTS, a.shirt)}
        <span class="lbl">${es() ? 'Pantalón' : 'Pants'}</span>${sw('pants', PANTS, a.pants)}
      </div></div>
      <button class="btn" data-act="createDone">${es() ? 'Empezar mi vida' : 'Start my life'}</button>
      <div class="btns"><button class="btn sm ghost" data-act="lang" data-arg="es">Español</button><button class="btn sm ghost" data-act="lang" data-arg="en">English</button></div>
    </div></div>`;
  }

  function drawPreview() {
    const c = layer.querySelector<HTMLCanvasElement>('canvas.preview');
    if (!c) return;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    g.save();
    g.scale(2.4, 2.4);
    drawAvatar(g, s.avatar, 33, 78, { left: false, facing: 'front', step: 0, t: performance.now() / 1000, action: Math.floor(performance.now() / 4000) % 3 === 2 ? 'wave' : 'none' });
    g.restore();
  }
  function nextStep(): string {
    if (s.debt > 0) return tx('stepDebt');
    if (s.shifts === 0) return es() ? 'Sal por la puerta para ir a tu primer turno de trabajo.' : 'Go out the door for your first work shift.';
    if (s.studying) return es() ? `Estudia en tu escritorio para terminar ${COURSE_BY_ID[s.studying.id].name.es}.` : `Study at your desk to finish ${COURSE_BY_ID[s.studying.id].name.en}.`;
    if (!s.courses.includes('finance') && s.cash < 40) return es() ? `Junta $40 para el curso Finanzas básicas. Cobras al terminar cada turno.` : `Save $40 for the Money basics course. You get paid after each shift.`;
    if (!s.courses.includes('finance')) return tx('stepFinance');
    if (!s.owned.includes('bike') && s.jobId === 'courier_foot') return tx('stepBike');
    if (s.savings < 200) return tx('stepSave');
    if (!s.courses.includes('customer')) return tx('stepCustomer');
    return tx('stepInvest');
  }

  function regionLine() {
    const r = regionOf(s.region);
    const infl = (s.priceIndex || 1) > 1.0001 ? ` · ${es() ? 'precios' : 'prices'} +${(((s.priceIndex || 1) - 1) * 100).toFixed(1)}%` : '';
    return `<p class="small regline">${r.icon} <b>${esc(r.name[L()])}</b> <span class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}</span><span class="muted">${infl}</span></p>`;
  }

  function homeView() {
    const nw = netWorth(s);
    const si = stageIndex(nw);
    const stage = STAGES[si];
    const next = STAGES[si + 1];
    const base = Math.max(0, stage.min === -Infinity ? 0 : stage.min);
    const prog = next ? Math.min(1, Math.max(0, (nw - base) / (next.min - base))) : 1;
    const pay = currentPay(s);
    const costs = weeklyCosts(s);
    const lw = s.lastWeek;
    const daysToPay = (4 - weekday(s) + 7) % 7;
    const whenEs = daysToPay === 0 ? 'hoy' : `en ${daysToPay} ${daysToPay === 1 ? 'día' : 'días'}`;
    const whenEn = daysToPay === 0 ? 'today' : `in ${daysToPay} ${daysToPay === 1 ? 'day' : 'days'}`;
    return `<section class="grid">
      <div class="card wide">
        <h2>${tx('netWorth')}</h2>
        <div class="chart">${sparkline(s.netHistory.length > 1 ? s.netHistory : [0, 0], 600, 140, { fill: true })}</div>
      </div>
      <div class="card">
        <h2>${tx('stage')}: ${esc(stage.name[L()])}</h2>
        <p class="muted">${esc(stage.life[L()])}</p>
        ${regionLine()}
        ${next ? `<div class="bar"><i style="width:${(prog * 100).toFixed(1)}%"></i></div>
        <div class="row between small"><span>${tx('nextStage')}: ${esc(next.name[L()])}</span><b>${m(next.min, 0)}</b></div>` : `<p>${tx('maxStage')}</p>`}
      </div>
      <div class="card">
        <h2>${tx('thisWeek')}</h2>
        <div class="kv"><span>${es() ? 'Ganado esta semana' : 'Earned this week'}</span><b class="pos">+${m(s.week.salary, 0)}</b></div>
        <div class="kv"><span>${es() ? 'Sueldo normal (5 turnos)' : 'Normal salary (5 shifts)'}</span><b>${m(pay, 0)}</b></div>
        <div class="kv"><span>${tx('weeklyCosts')}</span><b class="neg">-${m(costs, 0)}</b></div>
        <p class="muted small">${es() ? `Trabajas de lunes a viernes, un turno por día. Cobras al terminar cada turno. Los gastos de la casa se pagan el viernes (${whenEs}). Con el minijuego ganas más.` : `You work Monday to Friday, one shift a day. You get paid after each shift. Home costs are charged on Friday (${whenEn}). Do well in the minigame to earn more.`}</p>
        ${lw ? `<details><summary>${tx('lastWeek')}</summary>
          <div class="kv"><span>${tx('pay')}</span><b>${m(lw.salary)}</b></div>
          <div class="kv"><span>${tx('dividends')}</span><b>${m(lw.dividends)}</b></div>
          <div class="kv"><span>${tx('interest')}</span><b>${m(lw.interest)}</b></div>
          <div class="kv"><span>${tx('expenses')}</span><b>-${m(lw.expenses)}</b></div>
          <div class="kv"><span>${tx('surprise')}</span><b>-${m(lw.surprise)}</b></div>
        </details>` : ''}
      </div>
      <div class="card hint">
        <h2>${tx('nextStep')}</h2>
        <p>${esc(nextStep())}</p>
      </div>
      <div class="card wide">
        <h2>${es() ? 'Logros' : 'Achievements'} <span class="muted small">${meta.achievements.length}/${ACHIEVEMENTS.length}</span></h2>
        <p class="muted small">${es() ? `Récords: patrimonio ${m(meta.bestWorth, 0)} · ${meta.bestDays} días vividos · partida n.º ${meta.runs}` : `Records: net worth ${m(meta.bestWorth, 0)} · ${meta.bestDays} days lived · run #${meta.runs}`}</p>
        <ul class="achs">${ACHIEVEMENTS.map((a) => {
          const got = meta.achievements.includes(a.id);
          return `<li class="${got ? 'got' : ''}" title="${esc(a.desc[L()])}"><span>${got ? '🏆' : '🔒'}</span><b>${esc(a.name[L()])}</b><small>${esc(a.desc[L()])}</small></li>`;
        }).join('')}</ul>
      </div>
      <div class="card wide">
        <h2>${tx('news')}</h2>
        ${newsList(8)}
      </div>
    </section>`;
  }

  function newsList(n: number) {
    const hasHint = seesRumorOdds(s);
    return `<ul class="news">${s.news.slice(0, n).map((it) => {
      let badge = '';
      if (it.kind === 'rumor') {
        badge = `<span class="badge rumor">${tx('rumor')}</span>`;
        if (it.revealed) badge += `<span class="badge ${it.truth ? 'pos' : 'neg'}">${tx(it.truth ? 'isTrue' : 'isFalse')}</span>`;
        else if (hasHint && it.hint != null) badge += `<span class="badge">${tx('reliability')} ${Math.round(it.hint * 100)}%</span>`;
      } else if (it.kind === 'event') badge = `<span class="badge event">!</span>`;
      return `<li class="${it.tone}"><span class="d">${tx('day')} ${it.day + 1}</span> ${badge} ${esc(it.text[L()])}</li>`;
    }).join('')}</ul>`;
  }

  function risk(r: number) {
    return `<span class="risk" title="${tx('risk')}">${[1, 2, 3, 4].map((i) => `<i class="${i <= r ? 'on' : ''}"></i>`).join('')}</span>`;
  }

  function dayChange(id: string) {
    const st = s.stocks[id];
    const open = st.history.length > 1 ? st.history[st.history.length - 1] : st.intraday[0];
    return st.price / open - 1;
  }

  function marketView() {
    const nw = netWorth(s);
    const nextG = GROUPS.find((g) => !groupOpen(s, g.id));
    const groups = GROUPS.filter((g) => groupOpen(s, g.id)).map((g) => {
      const items = STOCKS.filter((d) => groupOf(d) === g.id);
      return `<div class="card wide flush"><div class="ghead pad"><h2>${esc(g.name[L()])}</h2></div><ul class="stocks">${items.map((d) => {
        const st = s.stocks[d.id];
        const ch = dayChange(d.id);
        return `<li data-act="stock" data-arg="${d.id}" tabindex="0">
          <div class="tk">${d.ticker}</div>
          <div class="nm"><b>${esc(d.name[L()])}</b><span class="muted small">${esc(SECTORS[d.sector][L()])} ${risk(d.risk)}</span></div>
          <div class="sp">${sparkline(st.history.slice(-30).concat(st.price), 90, 30)}</div>
          <div class="px"><b>${m(st.price)}</b><span class="${ch >= 0 ? 'pos' : 'neg'} small">${pct(ch, L())}</span></div>
        </li>`;
      }).join('')}</ul></div>`;
    }).join('');
    const next = nextG ? `<div class="card wide next"><span class="eyebrow">${es() ? 'Próximo desbloqueo' : 'Next unlock'}</span>
      <p><b>${esc(nextG.name[L()])}</b> · ${esc(nextG.need[L()])}</p>
      ${nextG.worth ? `<div class="bar"><i style="width:${(Math.min(1, Math.max(0, nw / nextG.worth)) * 100).toFixed(0)}%"></i></div><p class="muted small">${m(nw, 0)} / ${m(nextG.worth, 0)}</p>` : ''}</div>` : '';
    return `<section class="grid">${groups}${next}</section>`;
  }

  function stockView(id: string) {
    const d = STOCK_BY_ID[id];
    const st = s.stocks[id];
    const h = s.holdings[id];
    const ch = dayChange(id);
    const val = h ? h.shares * st.price : 0;
    const gain = h ? val - h.cost : 0;
    const can = canInvest(s);
    const mb = maxBuy(s, id);
    return `<section class="grid">
      <div class="card wide">
        <button class="link" data-act="back">← ${tx('back')}</button>
        <div class="row between wrap">
          <div><h2>${esc(d.name[L()])} <span class="muted">${d.ticker}</span></h2>
            <p class="muted small">${tx('sectorOf')}: ${esc(SECTORS[d.sector][L()])} · ${tx('risk')} ${risk(d.risk)}${d.dividend ? ` · ${tx('dividend')} ${pct(d.dividend, L())} ${tx('perYear')}` : ''}</p></div>
          <div class="px big"><b>${m(st.price)}</b><span class="${ch >= 0 ? 'pos' : 'neg'}">${pct(ch, L())} ${tx('today').toLowerCase()}</span></div>
        </div>
        <div class="chart">${sparkline(st.history.slice(-60).concat(st.intraday.slice(1)), 600, 160, { fill: true })}</div>
        <p class="desc">${esc(d.desc[L()])}</p>
      </div>
      <div class="card">
        <h2>${tx('buy')}</h2>
        ${can && !groupOpen(s, groupOf(d)) ? `<p class="muted">${es() ? 'Bloqueado. Necesitas' : 'Locked. You need'}: ${esc(GROUPS.find((g) => g.id === groupOf(d))!.need[L()])}</p>` : can ? `<div class="btns">
          <button class="btn" data-act="buy" data-arg="${id}" data-n="1">1</button>
          <button class="btn" data-act="buy" data-arg="${id}" data-n="10">10</button>
          <button class="btn" data-act="buy" data-arg="${id}" data-n="-1">${tx('max')} (${mb})</button>
        </div><p class="muted small">${tx('cash')}: ${m(s.cash)} · ${tx('fee')}</p>`
        : `<p class="muted">${tx('lockedMarket')}</p><button class="btn" data-act="tab" data-arg="work">${tx('goStudy')}</button>`}
      </div>
      <div class="card">
        <h2>${tx('sell')}</h2>
        ${h ? `<div class="kv"><span>${tx('youOwn')}</span><b>${h.shares} ${tx('shares')}</b></div>
          <div class="kv"><span>${tx('avgCost')}</span><b>${m(h.cost / h.shares)}</b></div>
          <div class="kv"><span>${tx('value')}</span><b>${m(val)}</b></div>
          <div class="kv"><span>${tx('gain')}</span><b class="${gain >= 0 ? 'pos' : 'neg'}">${m(gain)} (${pct(gain / h.cost, L())})</b></div>
          <div class="btns">
            <button class="btn ghost" data-act="sell" data-arg="${id}" data-n="1">1</button>
            <button class="btn ghost" data-act="sell" data-arg="${id}" data-n="10">10</button>
            <button class="btn ghost" data-act="sell" data-arg="${id}" data-n="-1">${tx('all')}</button>
          </div>` : `<p class="muted">0 ${tx('shares')}</p>`}
      </div>
    </section>`;
  }

  function portfolioView() {
    const pv = portfolioValue(s);
    const total = s.cash + s.savings + pv;
    const part = (x: number) => (total > 0 ? (x / total) * 100 : 0);
    const rows = Object.entries(s.holdings);
    const cost = rows.reduce((a, [, h]) => a + h.cost, 0);
    return `<section class="grid">
      <div class="card wide">
        <h2>${tx('breakdown')}</h2>
        <div class="stack"><i class="c1" style="width:${part(s.cash)}%"></i><i class="c2" style="width:${part(s.savings)}%"></i><i class="c3" style="width:${part(pv)}%"></i></div>
        <div class="legend"><span><i class="c1"></i>${tx('cash')} ${m(s.cash)}</span><span><i class="c2"></i>${tx('savings')} ${m(s.savings)}</span><span><i class="c3"></i>${tx('stocks')} ${m(pv)}</span>${s.debt > 0 ? `<span class="neg">${tx('debt')} -${m(s.debt)}</span>` : ''}</div>
      </div>
      <div class="card wide flush">
        ${rows.length ? `<div class="kv pad"><span>${tx('stocks')}</span><b class="${pv - cost >= 0 ? 'pos' : 'neg'}">${m(pv)} (${pct(cost ? pv / cost - 1 : 0, L())})</b></div>
        <ul class="stocks">${rows.map(([id, h]) => {
          const d = STOCK_BY_ID[id];
          const v = h.shares * s.stocks[id].price;
          const g = v / h.cost - 1;
          return `<li data-act="stock" data-arg="${id}" tabindex="0"><div class="tk">${d.ticker}</div>
            <div class="nm"><b>${esc(d.name[L()])}</b><span class="muted small">${h.shares} ${tx('shares')}</span></div>
            <div class="sp"></div>
            <div class="px"><b>${m(v)}</b><span class="${g >= 0 ? 'pos' : 'neg'} small">${pct(g, L())}</span></div></li>`;
        }).join('')}</ul>` : `<p class="muted pad">${tx('emptyPortfolio')}</p>`}
      </div>
    </section>`;
  }

  function amountBtns(act: string, cls = '') {
    return `<div class="btns">${[10, 100, 1000].map((n) => `<button class="btn ${cls}" data-act="${act}" data-n="${n}">${m(n, 0)}</button>`).join('')}
      <button class="btn ${cls}" data-act="${act}" data-n="-1">${tx('all')}</button></div>`;
  }

  function bankView() {
    return `<section class="grid">
      <div class="card">
        <h2>${tx('savingsAccount')}</h2>
        <div class="big">${m(s.savings)}</div>
        <p class="muted small">${tx('savingsNote')}</p>
        <h3>${tx('deposit')}</h3>${amountBtns('deposit')}
        <h3>${tx('withdraw')}</h3>${amountBtns('withdraw', 'ghost')}
      </div>
      <div class="card">
        <h2>${tx('debt')}</h2>
        ${s.debt > 0 ? `<div class="big neg">${m(s.debt)}</div><p class="muted small">${tx('debtNote')}</p>
          <button class="btn" data-act="paydebt">${tx('payDebt')}</button>` : `<p class="muted">${tx('noDebt')}</p>`}
      </div>
      <div class="card wide"><p class="muted small">${tx('disclaimer')}</p></div>
    </section>`;
  }

  function workView() {
    const job = JOB_BY_ID[s.jobId];
    const stud = s.studying ? COURSE_BY_ID[s.studying.id] : null;
    return `<section class="grid">
      <div class="card">
        <h2>${tx('currentJob')}</h2>
        <div class="big">${esc(job.name[L()])}</div>
        <p>${m(currentPay(s), 0)} ${tx('perWeek')} · ${s.jobDays} ${tx('daysWorked')}</p>
        ${stud ? `<h3>${tx('studying')}: ${esc(stud.name[L()])}</h3>
          <div class="bar"><i style="width:${Math.min(100, (s.studying!.progress / courseHours(stud.id)) * 100).toFixed(1)}%"></i></div>
          <p class="muted small">${s.studying!.progress.toFixed(1)} / ${courseHours(stud.id)} h · ${es() ? 'Estudia en el escritorio.' : 'Study at the desk.'}</p>` : ''}
      </div>
      <div class="card">
        <h2>${tx('jobs')}</h2>
        <ul class="opts">${JOBS.filter((j) => !j.soon && jobAvailable(s, j.id)).map((j) => {
          const cur = j.id === s.jobId;
          const av = true;
          const needs: string[] = [];
          if (j.needCourse) needs.push(COURSE_BY_ID[j.needCourse].name[L()]);
          if (j.needItem) needs.push(tx('needBike'));
          if (j.needTransport) needs.push(tx('needTransport'));
          return `<li class="${cur ? 'cur' : ''} ${av ? '' : 'locked'}">
            <div><b>${esc(j.name[L()])}</b><span class="muted small">${m(jobPay(s, j.id), 0)} ${tx('perWeek')}${!av && needs.length ? ` · ${tx('needs')}: ${esc(needs.join(', '))}` : ''}</span></div>
            ${j.soon ? `<span class="muted small">${tx('soon')}</span>` : cur ? `<span class="pill">${tx('current')}</span>` : `<button class="btn sm" data-act="job" data-arg="${j.id}" ${av ? '' : 'disabled'}>${tx('choose')}</button>`}
          </li>`;
        }).join('')}</ul>
        ${nextJob()}
      </div>
      <div class="card wide">
        <h2>${tx('courses')}</h2>
        <ul class="opts">${COURSES.filter(courseVisible).map((c) => {
          const done = s.courses.includes(c.id);
          const now = s.studying?.id === c.id;
          return `<li class="${done ? 'cur' : ''}">
            <div><b>${esc(c.name[L()])}</b><span class="muted small">${esc(c.desc[L()])} · ${m(c.cost, 0)} · ${courseHours(c.id)} h</span></div>
            ${done ? `<span class="pill">${tx('done')}</span>` : now ? `<span class="pill">${tx('studying')}</span>` : `<button class="btn sm" data-act="course" data-arg="${c.id}" ${s.studying || s.cash < c.cost ? 'disabled' : ''}>${es() ? 'Inscribirme' : 'Enroll'}</button>`}
          </li>`;
        }).join('')}</ul>
      </div>
    </section>`;
  }

  function nextJob() {
    const j = JOBS.find((x) => !x.soon && !jobAvailable(s, x.id));
    if (!j) return '';
    const needs: string[] = [];
    if (j.needCourse && !s.courses.includes(j.needCourse)) {
      const c = COURSE_BY_ID[j.needCourse].name[L()];
      needs.push(j.altContacts ? (es() ? `${c} o ${j.altContacts} contactos (tienes ${s.contacts})` : `${c} or ${j.altContacts} contacts (you have ${s.contacts})`) : c);
    }
    if (j.needItem && !s.owned.includes(j.needItem)) needs.push(tx('needBike'));
    if (j.needTransport && s.expenses.transport === 'foot') needs.push(tx('needTransport'));
    return `<div class="next"><span class="eyebrow">${es() ? 'Próximo trabajo' : 'Next job'}</span>
      <p><b>${esc(j.name[L()])}</b> · ${m(jobPay(s, j.id), 0)} ${tx('perWeek')}</p><p class="muted small">${tx('needs')}: ${esc(needs.join(', '))}</p></div>`;
  }

  function courseVisible(c: (typeof COURSES)[number]): boolean {
    if (s.courses.includes(c.id) || s.studying?.id === c.id) return true;
    if (c.id === 'crypto') return netWorth(s) >= 5000;
    if (c.id === 'license') return ['assistant', 'analyst', 'broker'].includes(s.jobId) || s.courses.includes('university');
    if (c.id !== 'finance' && !s.courses.includes('finance')) return false;
    return true;
  }

  function expensesView() {
    const costs = weeklyCosts(s);
    return `<section class="grid">
      <div class="card">
        <div class="kv"><span>${tx('weeklyTotal')}</span><b class="neg">-${m(costs, 0)}</b></div>
        <div class="kv"><span>${tx('pay')}</span><b class="pos">+${m(currentPay(s), 0)}</b></div>
      </div>
      <div class="card">
        <div class="kv"><span>${tx('wellbeing')}</span><b>${Math.round(s.wellbeing)}/100</b></div>
        <div class="bar ${s.wellbeing < 30 ? 'warn' : ''}"><i style="width:${s.wellbeing.toFixed(0)}%"></i></div>
        <p class="muted small">${tx('wellbeingNote')}</p>
        <div class="kv"><span>${tx('contacts')}</span><b>${s.contacts}</b></div>
        <p class="muted small">${tx('contactsNote')}</p>
      </div>
      ${EXPENSE_CATS.filter((c) => c !== 'housing').map((cat) => {
        const cur = expenseOpt(s, cat).id;
        return `<div class="card"><h2>${esc(EXPENSES[cat].name[L()])}</h2><ul class="opts">${EXPENSES[cat].options.map((o) => {
          const need = o.item && !s.owned.includes(o.item.id);
          return `<li class="${o.id === cur ? 'cur' : ''}">
            <div><b>${esc(o.name[L()])}</b><span class="muted small">${cat === 'food' ? '' : `${m(optCost(s, o.cost), 0)}/${tx('week').toLowerCase()} · `}${esc(o.note[L()])}</span></div>
            ${o.id === cur ? `<span class="pill">${tx('current')}</span>` : `<button class="btn sm" data-act="expense" data-arg="${cat}:${o.id}">${need ? `${tx('buyFor')} ${m(o.item!.price, 0)}` : tx('choose')}</button>`}
          </li>`;
        }).join('')}</ul></div>`;
      }).join('')}
    </section>`;
  }


  function ticker() {
    const items = s.news.slice(0, 6).map((n) => `<span class="${n.tone}">${n.kind === 'rumor' ? `[${tx('rumor')}] ` : ''}${esc(n.text[L()])}</span>`).join('<b>•</b>');
    return `<footer class="ticker"><div class="track">${items}<b>•</b>${items}</div></footer>`;
  }

  function overlays() {
    let out = '';
    if (s.gameOver) {
      const days = Math.floor(s.day);
      return out + `<div class="overlay"><div class="modal bad gameover" role="dialog" aria-modal="true">
        <div class="eyebrow">${es() ? 'Fin de la partida' : 'Game over'}</div>
        <h2>${es() ? '¡Bancarrota!' : 'Bankrupt!'}</h2>
        <p>${es() ? `Tu deuda pasó de $1.000 y el banco te cerró todo. Viviste ${days} días.` : `Your debt went over $1,000 and the bank shut you down. You lived ${days} days.`}</p>
        <div class="kv"><span>${es() ? 'Tu mejor patrimonio en esta partida' : 'Best net worth this run'}</span><b>${m(s.stats.maxWorth, 0)}</b></div>
        <div class="kv"><span>${es() ? 'Récord de patrimonio' : 'Net worth record'}</span><b>${m(meta.bestWorth, 0)}</b></div>
        <div class="kv"><span>${es() ? 'Récord de días' : 'Days record'}</span><b>${meta.bestDays}</b></div>
        <div class="kv"><span>${es() ? 'Logros' : 'Achievements'}</span><b>${meta.achievements.length}/${ACHIEVEMENTS.length}</b></div>
        <p class="muted small">${es() ? 'Consejo: no gastes más de lo que ganas, guarda algo en el banco y cuida tu salud para no terminar en el hospital.' : "Tip: don't spend more than you earn, keep some savings and take care of your health to avoid the hospital."}</p>
        <button class="btn" data-act="restart">${es() ? 'Empezar de cero' : 'Start over'}</button>
      </div></div>`;
    }
    if (s.won && !s.wonSeen) {
      const days = Math.floor(s.day) + 1;
      return out + `<div class="overlay"><div class="modal good winbox" role="dialog" aria-modal="true">
        <div class="eyebrow">${es() ? 'Capítulo 8 completado' : 'Chapter 8 complete'}</div>
        <div class="trophy">🏆</div>
        <h2>${es() ? '¡Ganaste! Eres millonario' : 'You won! You are a millionaire'}</h2>
        <p>${es() ? `${esc(s.avatar.name)} empezó sin nada y llegó al millón en ${days} días.` : `${esc(s.avatar.name)} started with nothing and reached a million in ${days} days.`}</p>
        <div class="kv"><span>${es() ? 'Patrimonio' : 'Net worth'}</span><b>${m(netWorth(s), 0)}</b></div>
        <div class="kv"><span>${es() ? 'Días jugados' : 'Days played'}</span><b>${days}</b></div>
        <div class="kv"><span>${es() ? 'Turnos trabajados' : 'Shifts worked'}</span><b>${s.shifts}</b></div>
        <div class="kv"><span>${es() ? 'Ganancia en bolsa' : 'Market profit'}</span><b>${m(s.stats.profit, 0)}</b></div>
        <div class="kv"><span>${es() ? 'Logros' : 'Achievements'}</span><b>${meta.achievements.length}/${ACHIEVEMENTS.length}</b></div>
        <p class="muted small">${es() ? 'Puedes seguir jugando libre: tu casa, tu dinero y tus logros se quedan.' : 'You can keep playing freely: your home, money and achievements stay.'}</p>
        <button class="btn" data-act="wonOk">${es() ? 'Seguir jugando' : 'Keep playing'}</button>
      </div></div>`;
    }
    if (ui.game) return out + gameView(ui.game, L(), shiftPay(s), ui.gameFor);
    if (ui.epic?.kind === 'bell') return out + epicView();
    const prog = progressOverlay();
    if (prog) return out + prog;
    if (ui.phone && !ui.modal) out += phoneView();
    const cr = crisisText(s);
    if (cr && !ui.modal && !creating()) {
      const st = s.stocks[s.crisis!.id];
      const h = s.holdings[s.crisis!.id];
      return out + `<div class="overlay"><div class="modal event" role="dialog" aria-modal="true">
        <div class="eyebrow">${es() ? 'Noticia de último minuto' : 'Breaking news'}</div>
        <h2>${esc(cr.title[L()])}</h2><p>${esc(cr.text[L()])}</p>
        <p class="muted small">${es() ? 'Tienes' : 'You own'} ${h?.shares ?? 0} ${tx('shares')} · ${es() ? 'precio' : 'price'} ${m(st.price)} · ${tx('gain')} <b class="${h && h.shares * st.price - h.cost >= 0 ? 'pos' : 'neg'}">${h ? m(h.shares * st.price - h.cost) : '-'}</b></p>
        <div class="evopts">
          <button class="btn" data-act="crisis" data-n="0">${es() ? 'Vender todo' : 'Sell everything'}</button>
          <button class="btn ghost" data-act="crisis" data-n="1">${es() ? 'Aguantar' : 'Hold'}</button>
          <button class="btn ghost" data-act="crisis" data-n="2" ${s.cash < st.price + 1 ? 'disabled' : ''}>${es() ? 'Comprar más' : 'Buy more'}</button>
        </div></div></div>`;
    }
    const ev = s.event ? EVENT_BY_ID[s.event] : null;
    if (ev && !ui.modal && !creating()) {
      out += `<div class="overlay"><div class="modal event" role="dialog" aria-modal="true">
        <div class="eyebrow">${es() ? 'Decisión' : 'Decision'}</div>
        <h2>${esc(ev.title[L()])}</h2><p>${esc(ev.text[L()])}</p>
        <div class="evopts">${ev.options.map((o, i) => `<button class="btn ${i ? 'ghost' : ''}" data-act="event" data-n="${i}" ${o.cost && s.cash < o.cost ? 'disabled' : ''}>${esc(o.label[L()])}</button>`).join('')}</div>
      </div></div>`;
    }
    if (ui.modal) {
      const n = ui.modal;
      const title = n.title ? n.title[L()] : '';
      out += `<div class="overlay"><div class="modal ${n.kind}" role="dialog" aria-modal="true">
        ${n.kind === 'learn' ? `<div class="eyebrow">${tx('learned')}</div>` : ''}
        ${title ? `<h2>${esc(title)}</h2>` : ''}
        <p>${esc(n.text[L()])}</p>
        <button class="btn" data-act="closeModal">${tx('continue')}</button>
      </div></div>`;
    }
    if (ui.settings) out += settingsView();
    return out;
  }

  function settingsView() {
    const tab = ui.optTab;
    const T = (id: UI['optTab'], label: string) => `<button class="otab ${tab === id ? 'on' : ''}" data-act="optTab" data-arg="${id}">${label}</button>`;
    const onoff = (act: string, on: boolean, arg = '') => `<button class="btn sm ${on ? '' : 'ghost'}" data-act="${act}"${arg ? ` data-arg="${arg}"` : ''}>${tx(on ? 'on' : 'off')}</button>`;
    const choice = (act: string, cur: string, opts: [string, string][]) => `<span class="btns seg">${opts.map(([v, label]) => `<button class="btn sm ${cur === v ? '' : 'ghost'}" data-act="${act}" data-arg="${v}">${label}</button>`).join('')}</span>`;
    const range = (key: 'musicVol' | 'sfxVol', on: boolean) => `<input type="range" min="0" max="100" step="5" class="vol" data-range="${key}" value="${s.settings[key]}" ${on ? '' : 'disabled'} aria-label="${key}"><b class="volnum">${s.settings[key]}%</b>`;
    let body = '';
    if (tab === 'sound') {
      body = `
        <div class="kv"><span>${es() ? 'Música' : 'Music'}</span>${onoff('music', s.settings.music)}</div>
        <div class="vrow">${range('musicVol', s.settings.music)}</div>
        <div class="kv"><span>${es() ? 'Sonidos' : 'Sounds'}</span>${onoff('sfx', s.settings.sfx)}</div>
        <div class="vrow">${range('sfxVol', s.settings.sfx)}</div>
        <p class="muted small">${es() ? 'Cuando cambias de pestaña o de app, el juego se queda en silencio.' : 'The game goes silent when you switch tabs or apps.'}</p>`;
    } else if (tab === 'screen') {
      body = `
        <div class="kv"><span>${es() ? 'Tamaño de letra' : 'Text size'}</span>${choice('bigText', s.settings.bigText ? 'big' : 'normal', [['normal', es() ? 'Normal' : 'Normal'], ['big', es() ? 'Grande' : 'Large']])}</div>
        <div class="kv"><span>${es() ? 'Joystick en pantalla' : 'On-screen joystick'}</span>${choice('joyMode', s.settings.joystick, [['auto', es() ? 'Auto' : 'Auto'], ['on', es() ? 'Sí' : 'On'], ['off', 'No']])}</div>
        <div class="kv"><span>${es() ? 'Pantalla completa' : 'Full screen'}</span><button class="btn sm ${document.fullscreenElement ? '' : 'ghost'}" data-act="fullscreen">${document.fullscreenElement ? (es() ? 'Salir' : 'Exit') : (es() ? '⛶ Activar' : '⛶ Turn on')}</button></div>
        <p class="muted small">${es() ? 'En el celular, la pantalla completa también gira el juego a horizontal (si tu celular lo permite).' : 'On phones, full screen also turns the game sideways (if your phone allows it).'}</p>`;
    } else if (tab === 'game') {
      body = `
        <div class="kv"><span>${tx('language')}</span>${choice('lang', L(), [['es', 'Español'], ['en', 'English']])}</div>
        <div class="kv"><span>${es() ? 'Velocidad al empezar' : 'Starting speed'}</span>${choice('startSpeed', String(s.settings.startSpeed), [['1', 'x1'], ['2', 'x2'], ['4', 'x4']])}</div>
        <div class="kv"><span>${tx('eduMode')}</span>${onoff('edu', s.settings.edu)}</div>
        <p class="muted small">${es() ? 'El modo educativo te explica cada cosa nueva una sola vez. Puedes volver a leerlas en la pestaña Guía.' : 'Learning mode explains each new thing once. Read them again in the Guide tab.'}</p>`;
    } else if (tab === 'guide') {
      const got = Object.entries(LESSONS).filter(([k]) => s.learned.includes(k));
      body = `
        <button class="btn ghost" data-act="replayTut">🔁 ${es() ? 'Ver el tutorial otra vez' : 'Replay the tutorial'}</button>
        <h3>${es() ? 'Lo que aprendiste' : 'What you learned'} (${got.length}/${Object.keys(LESSONS).length})</h3>
        ${got.length ? `<div class="guide">${got.map(([, l]) => `<details><summary>${esc(l.title[L()])}</summary><p>${esc(l.text[L()])}</p></details>`).join('')}</div>`
          : `<p class="muted small">${es() ? 'Todavía no aprendiste nada nuevo. Los mensajes de "Aprendiste" aparecen aquí cuando salen.' : 'Nothing learned yet. "You learned" messages show up here once they appear.'}</p>`}`;
    } else {
      body = `
        <button class="btn ghost" data-act="saveNow">💾 ${es() ? 'Guardar ahora' : 'Save now'}</button>
        <p class="muted small">${es() ? 'El juego también se guarda solo cada pocos segundos.' : 'The game also saves itself every few seconds.'}</p>
        ${ui.confirmNew ? `<p class="neg">${tx('newGameConfirm')}</p><div class="btns">
            <button class="btn danger" data-act="newGame">${tx('yesDelete')}</button>
            <button class="btn ghost" data-act="cancelNew">${tx('cancel')}</button></div>`
          : `<button class="btn ghost" data-act="askNew">${tx('newGame')}</button>`}
        <p class="muted small">${es() ? 'Controles: clic o toque para caminar, WASD o flechas, E para usar, Esc para el menú.' : 'Controls: click or tap to walk, WASD or arrows, E to use, Esc for the menu.'}</p>
        <p class="muted small">${tx('disclaimer')} · v1.7 · LM3Games</p>`;
    }
    return `<div class="overlay"><div class="modal opts-modal" role="dialog" aria-modal="true">
        <h2>${tx('settings')}</h2>
        <div class="otabs">${T('sound', es() ? '🔊 Sonido' : '🔊 Sound')}${T('screen', es() ? '🖥 Pantalla' : '🖥 Screen')}${T('game', es() ? '🎮 Juego' : '🎮 Game')}${T('guide', es() ? '📘 Guía' : '📘 Guide')}${T('save', es() ? '💾 Partida' : '💾 Save')}</div>
        <div class="obody">${body}</div>
        <button class="btn" data-act="closeSettings">${tx('close')}</button>
      </div></div>`;
  }

  function logo() {
    return `<div class="logo">
      <svg class="logoart" viewBox="0 0 320 130" aria-hidden="true">
        <defs><linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="#16a34a"/><stop offset="1" stop-color="#4ade80"/></linearGradient></defs>
        <polyline points="10,120 70,92 110,104 170,62 210,74 290,18" fill="none" stroke="url(#lg)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
        <polygon points="300,8 296,40 270,20" fill="#4ade80"/>
        <g transform="translate(120 8)">
          <path d="M14 20 Q0 2 18 0 Q12 10 26 18 Z" fill="#f5e6c8" stroke="#3b2414" stroke-width="2"/>
          <path d="M66 20 Q80 2 62 0 Q68 10 54 18 Z" fill="#f5e6c8" stroke="#3b2414" stroke-width="2"/>
          <path d="M20 16 Q40 8 60 16 L58 44 Q56 62 40 64 Q24 62 22 44 Z" fill="#7c4a2a" stroke="#3b2414" stroke-width="2.5"/>
          <ellipse cx="40" cy="54" rx="13" ry="9" fill="#e9b48f" stroke="#3b2414" stroke-width="2"/>
          <circle cx="35" cy="54" r="2" fill="#3b2414"/><circle cx="45" cy="54" r="2" fill="#3b2414"/>
          <circle cx="31" cy="32" r="4" fill="#fff"/><circle cx="49" cy="32" r="4" fill="#fff"/>
          <circle cx="32" cy="33" r="2" fill="#111"/><circle cx="50" cy="33" r="2" fill="#111"/>
          <path d="M26 24 L36 27 M54 24 L44 27" stroke="#3b2414" stroke-width="2.5" stroke-linecap="round"/>
        </g>
      </svg>
      <h1><span>BULL</span> <span>RUN</span></h1>
      <p>${es() ? 'De cero a millonario' : 'From zero to millionaire'}</p>
    </div>`;
  }

  function titleView() {
    const has = !!s.avatar.name;
    const b = (act: string, label: string, cls = 'ghost', arg = '') => `<button class="btn big ${cls}" data-act="${act}"${arg ? ` data-arg="${arg}"` : ''}>${label}</button>`;
    return `<div class="title">
      ${logo()}
      <nav class="tmenu">
        ${has ? `<div class="savecard"><b>${esc(s.avatar.name)}</b><span>${regionOf(s.region).icon} ${es() ? 'Día' : 'Day'} ${Math.floor(s.day) + 1} · ${es() ? 'Cap.' : 'Ch.'} ${Math.min(s.chapter + 1, CHAPTERS.length)}/${CHAPTERS.length} · ${m(netWorth(s), 0)}</span></div>${b('continue', es() ? '▶ Continuar' : '▶ Continue', '')}` : ''}
        ${b('titleNew', es() ? '✨ Nueva partida' : '✨ New game', has ? 'ghost' : '')}
        <div class="trow">
          ${b('settings', es() ? '⚙ Opciones' : '⚙ Options')}
          ${b('panel', es() ? '🏆 Logros' : '🏆 Achievements', 'ghost', 'achs')}
        </div>
        <div class="trow">
          ${b('panel', es() ? '❓ Cómo jugar' : '❓ How to play', 'ghost', 'how')}
          ${b('panel', es() ? '⭐ Créditos' : '⭐ Credits', 'ghost', 'credits')}
        </div>
      </nav>
      <p class="tfoot">LM3Games · v1.3</p>
    </div>`;
  }

  function panelView() {
    if (!ui.panel) return '';
    const close = `<button class="btn" data-act="closePanel">${es() ? 'Volver' : 'Back'}</button>`;
    let body = '';
    if (ui.panel === 'confirmNew') {
      return `<div class="overlay"><div class="modal" role="dialog" aria-modal="true">
        <h2>${es() ? '¿Empezar una partida nueva?' : 'Start a new game?'}</h2>
        <p>${es() ? `Se borrará la partida de ${esc(s.avatar.name)}. Tus logros y récords se quedan.` : `${esc(s.avatar.name)}'s game will be deleted. Your achievements and records stay.`}</p>
        <div class="btns"><button class="btn danger" data-act="confirmNewYes">${es() ? 'Sí, empezar de cero' : 'Yes, start over'}</button>
        <button class="btn ghost" data-act="closePanel">${tx('cancel')}</button></div></div></div>`;
    }
    if (ui.panel === 'achs') {
      body = `<h2>${es() ? 'Logros y récords' : 'Achievements and records'}</h2>
        <div class="recs">
          <div><span>${es() ? 'Mejor patrimonio' : 'Best net worth'}</span><b>${m(meta.bestWorth, 0)}</b></div>
          <div><span>${es() ? 'Más días vividos' : 'Most days lived'}</span><b>${meta.bestDays}</b></div>
          <div><span>${es() ? 'Partidas' : 'Runs'}</span><b>${meta.runs}</b></div>
          <div><span>${es() ? 'Logros' : 'Achievements'}</span><b>${meta.achievements.length}/${ACHIEVEMENTS.length}</b></div>
        </div>
        <ul class="achs">${ACHIEVEMENTS.map((a) => {
          const got = meta.achievements.includes(a.id);
          return `<li class="${got ? 'got' : ''}"><span>${got ? '🏆' : '🔒'}</span><b>${esc(a.name[L()])}</b><small>${esc(a.desc[L()])}</small></li>`;
        }).join('')}</ul>`;
    } else if (ui.panel === 'how') {
      const sec = (icon: string, h: string, p: string) => `<div class="how"><span>${icon}</span><div><b>${h}</b><p>${p}</p></div></div>`;
      body = `<h2>${es() ? 'Cómo jugar' : 'How to play'}</h2>` + (es() ? [
        sec('🎯', 'Tu meta', 'Empiezas sin nada y en casa de tus papás. Completa los 8 capítulos (arriba ves sus metas) hasta tener tu primer millón.'),
        sec('🚶', 'Moverte', 'Toca o haz clic en el piso o en un mueble para ir. En PC también: WASD o flechas, E para usar, Esc para el menú.'),
        sec('🍔', 'Necesidades', 'Come en la cocina, duerme de noche, ve tele para el ánimo. Si tu salud llega a 0 terminas en el hospital.'),
        sec('💼', 'Trabajo', 'Sal por la puerta de lunes a viernes para tu turno. Con el minijuego ganas más. Estudia en el escritorio para mejores trabajos.'),
        sec('📈', 'Dinero', 'En la PC: banco (seguro, poco interés) y bolsa (más riesgo). Los gastos se pagan cada viernes. Las casas se compran con un solo pago.'),
        sec('🏠', 'Casa y ropa', 'Mejora muebles, múdate y compra ropa en la PC. Cada cosa te da un beneficio.'),
        sec('⚠️', 'Cuidado', 'Si tu deuda pasa de $1.000 pierdes la partida. Tus logros se quedan.'),
      ] : [
        sec('🎯', 'Your goal', 'You start with nothing at your parents\' place. Complete the 8 chapters (goals at the top) until you make your first million.'),
        sec('🚶', 'Moving', 'Tap or click the floor or furniture to go there. On PC: WASD or arrows, E to use, Esc for the menu.'),
        sec('🍔', 'Needs', 'Eat in the kitchen, sleep at night, watch TV for mood. If health hits 0 you end up in hospital.'),
        sec('💼', 'Work', 'Go out the door Monday to Friday for your shift. The minigame pays more. Study at the desk for better jobs.'),
        sec('📈', 'Money', 'On the PC: bank (safe, low interest) and stocks (more risk). Expenses are paid every Friday. Homes are bought with one payment.'),
        sec('🏠', 'Home and clothes', 'Upgrade furniture, move and buy clothes on the PC. Each one gives a bonus.'),
        sec('⚠️', 'Careful', 'If your debt goes over $1,000 you lose. Achievements stay.'),
      ]).join('');
    } else {
      body = `<h2>${es() ? 'Créditos' : 'Credits'}</h2>
        <div class="credits">
          <p class="big2">Bull Run</p>
          <p>${es() ? 'Un juego de' : 'A game by'} <b>LM3Games</b> · LM3 Estudio</p>
          <p>${es() ? 'Idea y dirección' : 'Idea and direction'}: <b>Lufo</b></p>
          <p>${es() ? 'Míralo en el canal gamer' : 'Watch it on the gaming channel'} <b>lufo23</b></p>
          <p class="muted small">${es() ? 'Programación, arte y música hechos con código, con ayuda de Claude (IA).' : 'Code, art and music made with code, with help from Claude (AI).'}</p>
          <p class="muted small">${tx('disclaimer')}</p>
        </div>`;
    }
    return `<div class="overlay"><div class="modal panel" role="dialog" aria-modal="true">${body}${close}</div></div>`;
  }

  function pauseView() {
    return `<div class="overlay"><div class="modal pausebox" role="dialog" aria-modal="true">
      <div class="eyebrow">${es() ? 'Juego en pausa' : 'Game paused'}</div>
      <h2>${esc(s.avatar.name)} · ${es() ? 'Día' : 'Day'} ${Math.floor(s.day) + 1}</h2>
      <button class="btn big" data-act="resume">▶ ${es() ? 'Seguir jugando' : 'Resume'}</button>
      <button class="btn big ghost" data-act="settings">⚙ ${es() ? 'Opciones' : 'Options'}</button>
      <button class="btn big ghost" data-act="saveNow">💾 ${es() ? 'Guardar' : 'Save'}</button>
      <button class="btn big ghost" data-act="quit">🏠 ${es() ? 'Salir al inicio' : 'Quit to title'}</button>
    </div></div>`;
  }

  function applyPrefs() {
    setVolumes(s.settings.musicVol, s.settings.sfxVol);
    document.documentElement.classList.toggle('bigtext', !!s.settings.bigText);
    root.classList.toggle('joy-on', s.settings.joystick === 'on');
    root.classList.toggle('joy-off', s.settings.joystick === 'off');
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        await o.lock?.('landscape').catch(() => undefined);
      }
    } catch {
      ui.toast = { text: es() ? 'Tu navegador no deja usar pantalla completa aquí.' : "Your browser doesn't allow full screen here.", bad: true, until: performance.now() + 2500 };
    }
    render();
  }
  document.addEventListener('fullscreenchange', () => render());

  applyPrefs();
  document.documentElement.lang = s.settings.lang;
  render();
  requestAnimationFrame(frame);
  // Para pruebas desde la consola.
  (window as unknown as { bullrun: () => GameState }).bullrun = () => s;
  (window as unknown as { bullrunMini: (k: MiniKind | null) => void }).bullrunMini = (k) => { ui.game = k ? newMiniGame(k, L()) : null; render(); };
  return () => s;
}
