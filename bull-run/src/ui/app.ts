// Interfaz del juego: dibuja las pantallas y conecta los botones con el motor.

import morphdom from 'morphdom';
import {
  COURSES, EXPENSES, EXPENSE_CATS, JOBS, JOB_BY_ID, COURSE_BY_ID, SECTORS, STAGES, STOCKS, STOCK_BY_ID,
} from '../game/data';
import {
  TICKS_PER_DAY, buy, canInvest, currentPay, deposit, expenseOpt, jobAvailable, maxBuy, netWorth,
  newGame, payDebt, portfolioValue, sell, setExpense, setJob, stageIndex, startCourse, tick, weeklyCosts, withdraw,
  type Result,
} from '../game/engine';
import { deleteSave, loadGame, saveGame } from '../game/save';
import type { ExpenseCat, GameState, Notice, Speed } from '../game/types';
import { esc, money, pct, sparkline } from './format';
import { t, type Key } from './i18n';

type Tab = 'home' | 'market' | 'portfolio' | 'bank' | 'work' | 'expenses';
const TABS: Tab[] = ['home', 'market', 'portfolio', 'bank', 'work', 'expenses'];

const ICONS: Record<Tab, string> = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  market: '<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
  portfolio: '<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M9 7V5h6v2"/>',
  bank: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>',
  work: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 5-7 8-7s7 2 8 7"/>',
  expenses: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
};

interface UI {
  tab: Tab;
  stockId: string | null;
  modal: Notice | null;
  settings: boolean;
  confirmNew: boolean;
  toast: { text: string; bad: boolean; until: number } | null;
  resumeSpeed: Speed;
}

export function startApp(root: HTMLElement, restored?: GameState): () => GameState {
  let s: GameState = restored ?? loadGame() ?? newGame();
  const ui: UI = { tab: 'home', stockId: null, modal: null, settings: false, confirmNew: false, toast: null, resumeSpeed: 1 };
  const L = () => s.settings.lang;
  const tx = (k: Key) => t(L(), k);
  const m = (n: number, d?: number) => money(n, L(), d);

  // ---------- Bucle de tiempo ----------
  let acc = 0;
  let last = performance.now();
  let lastRender = 0;
  let lastSave = 0;

  function frame(now: number) {
    const dt = Math.min(1, (now - last) / 1000);
    last = now;
    const paused = ui.modal || ui.settings;
    if (!paused && s.settings.speed > 0) {
      acc += dt * s.settings.speed;
      // 1 tick por segundo en x1: un día del juego dura 20 segundos.
      while (acc >= 1) {
        acc -= 1;
        tick(s);
      }
    }
    if (!ui.modal && s.inbox.length) {
      ui.modal = s.inbox.shift()!;
    }
    if (ui.toast && now > ui.toast.until) ui.toast = null;
    if (now - lastRender > 250) {
      render();
      lastRender = now;
    }
    if (now - lastSave > 5000) {
      saveGame(s);
      lastSave = now;
    }
    requestAnimationFrame(frame);
  }

  // ---------- Acciones ----------
  function run(r: Result) {
    if (!r.ok) ui.toast = { text: r.reason[L()], bad: true, until: performance.now() + 2500 };
    render();
  }

  root.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    const act = el.dataset.act!;
    const arg = el.dataset.arg ?? '';
    const n = Number(el.dataset.n ?? 0);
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
      case 'job': return run(setJob(s, arg));
      case 'expense': {
        const [cat, id] = arg.split(':');
        return run(setExpense(s, cat as ExpenseCat, id));
      }
      case 'closeModal': ui.modal = null; break;
      case 'settings': ui.settings = true; ui.confirmNew = false; break;
      case 'closeSettings': ui.settings = false; break;
      case 'lang': s.settings.lang = arg === 'en' ? 'en' : 'es'; document.documentElement.lang = s.settings.lang; break;
      case 'edu': s.settings.edu = !s.settings.edu; break;
      case 'askNew': ui.confirmNew = true; break;
      case 'cancelNew': ui.confirmNew = false; break;
      case 'newGame': {
        const lang = L();
        deleteSave();
        s = newGame(undefined, lang);
        Object.assign(ui, { tab: 'home', stockId: null, modal: null, settings: false, confirmNew: false });
        break;
      }
    }
    saveGame(s);
    render();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveGame(s);
  });

  // ---------- Pantallas ----------
  function render() {
    const html = `<div id="app" class="shell">${header()}${nav()}<main class="main">${view()}</main>${ticker()}${overlays()}</div>`;
    morphdom(root, html);
  }

  function header() {
    const nw = netWorth(s);
    const hist = s.netHistory;
    const prev = hist.length > 1 ? hist[hist.length - 2] : 0;
    const diff = nw - prev;
    const speeds: Speed[] = [0, 1, 2, 4];
    const day = Math.floor(s.day) + 1;
    const dayFrac = (s.tick % TICKS_PER_DAY) / TICKS_PER_DAY;
    return `<header class="top">
      <div class="brand">Bull Run <span class="tag">${tx('prototype')}</span></div>
      <div class="worth">
        <div class="label">${tx('netWorth')}</div>
        <div class="big ${nw < 0 ? 'neg' : ''}">${m(nw)}</div>
        <div class="delta ${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? '▲' : '▼'} ${m(Math.abs(diff))} ${tx('today').toLowerCase()}</div>
      </div>
      <div class="chips">
        <div class="chip"><span>${tx('cash')}</span><b>${m(s.cash)}</b></div>
        <div class="chip"><span>${tx('day')} ${day}</span><div class="daybar"><i style="width:${(dayFrac * 100).toFixed(0)}%"></i></div></div>
      </div>
      <div class="controls">
        ${speeds.map((sp) => `<button class="spd ${s.settings.speed === sp ? 'on' : ''}" data-act="speed" data-arg="${sp}" aria-label="${sp === 0 ? tx('pause') : 'x' + sp}">${sp === 0 ? '❚❚' : 'x' + sp}</button>`).join('')}
        <button class="gear" data-act="settings" aria-label="${tx('settings')}">⚙</button>
      </div>
    </header>`;
  }

  function nav() {
    return `<nav class="nav">${TABS.map((k) => `<button class="navbtn ${ui.tab === k ? 'on' : ''}" data-act="tab" data-arg="${k}">
      <svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg><span>${tx(k)}</span></button>`).join('')}</nav>`;
  }

  function view() {
    switch (ui.tab) {
      case 'home': return homeView();
      case 'market': return ui.stockId ? stockView(ui.stockId) : marketView();
      case 'portfolio': return portfolioView();
      case 'bank': return bankView();
      case 'work': return workView();
      case 'expenses': return expensesView();
    }
  }

  function nextStep(): string {
    if (s.debt > 0) return tx('stepDebt');
    if (!s.courses.includes('finance') && s.studying?.id !== 'finance') return tx('stepFinance');
    if (!s.owned.includes('bike') && s.jobId === 'courier_foot') return tx('stepBike');
    if (s.savings < 200) return tx('stepSave');
    if (!s.courses.includes('customer') && s.studying?.id !== 'customer') return tx('stepCustomer');
    return tx('stepInvest');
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
    const daysToPay = 7 - (Math.floor(s.day) % 7);
    return `<section class="grid">
      <div class="card wide">
        <h2>${tx('netWorth')}</h2>
        <div class="chart">${sparkline(s.netHistory.length > 1 ? s.netHistory : [0, 0], 600, 140, { fill: true })}</div>
      </div>
      <div class="card">
        <h2>${tx('stage')}: ${esc(stage.name[L()])}</h2>
        <p class="muted">${esc(stage.life[L()])}</p>
        ${next ? `<div class="bar"><i style="width:${(prog * 100).toFixed(1)}%"></i></div>
        <div class="row between small"><span>${tx('nextStage')}: ${esc(next.name[L()])}</span><b>${m(next.min, 0)}</b></div>` : `<p>${tx('maxStage')}</p>`}
      </div>
      <div class="card">
        <h2>${tx('thisWeek')}</h2>
        <div class="kv"><span>${tx('pay')}</span><b class="pos">+${m(pay, 0)}</b></div>
        <div class="kv"><span>${tx('weeklyCosts')}</span><b class="neg">-${m(costs, 0)}</b></div>
        <div class="kv"><span>${tx('result')}</span><b class="${pay - costs >= 0 ? 'pos' : 'neg'}">${m(pay - costs, 0)}</b></div>
        <p class="muted small">${L() === 'es' ? `El sueldo se cobra cada día. Los gastos se cobran en ${daysToPay} ${daysToPay === 1 ? 'día' : 'días'}.` : `Salary is paid daily. Costs are charged in ${daysToPay} ${daysToPay === 1 ? 'day' : 'days'}.`}</p>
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
        <h2>${tx('news')}</h2>
        ${newsList(8)}
      </div>
    </section>`;
  }

  function newsList(n: number) {
    const hasHint = s.courses.includes('news');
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
    const locked = !canInvest(s)
      ? `<div class="card hint wide"><p>${tx('lockedMarket')}</p><button class="btn" data-act="tab" data-arg="work">${tx('goStudy')}</button></div>`
      : '';
    return `<section class="grid">${locked}<div class="card wide flush"><ul class="stocks">${STOCKS.map((d) => {
      const st = s.stocks[d.id];
      const ch = dayChange(d.id);
      return `<li data-act="stock" data-arg="${d.id}" tabindex="0">
        <div class="tk">${d.ticker}</div>
        <div class="nm"><b>${esc(d.name[L()])}</b><span class="muted small">${esc(SECTORS[d.sector][L()])} ${risk(d.risk)}</span></div>
        <div class="sp">${sparkline(st.history.slice(-30).concat(st.price), 90, 30)}</div>
        <div class="px"><b>${m(st.price)}</b><span class="${ch >= 0 ? 'pos' : 'neg'} small">${pct(ch, L())}</span></div>
      </li>`;
    }).join('')}</ul></div></section>`;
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
        ${can ? `<div class="btns">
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
          <div class="bar"><i style="width:${Math.min(100, (s.studying!.progress / stud.days) * 100).toFixed(1)}%"></i></div>
          <p class="muted small">${s.studying!.progress.toFixed(1)} / ${stud.days} ${tx('days')} · ${tx('studyNote')}</p>` : ''}
      </div>
      <div class="card">
        <h2>${tx('jobs')}</h2>
        <ul class="opts">${JOBS.map((j) => {
          const cur = j.id === s.jobId;
          const av = jobAvailable(s, j.id);
          const needs: string[] = [];
          if (j.needCourse) needs.push(COURSE_BY_ID[j.needCourse].name[L()]);
          if (j.needItem) needs.push(tx('needBike'));
          if (j.needTransport) needs.push(tx('needTransport'));
          return `<li class="${cur ? 'cur' : ''} ${av ? '' : 'locked'}">
            <div><b>${esc(j.name[L()])}</b><span class="muted small">${m(j.pay, 0)} ${tx('perWeek')}${!av && needs.length ? ` · ${tx('needs')}: ${esc(needs.join(', '))}` : ''}</span></div>
            ${j.soon ? `<span class="muted small">${tx('soon')}</span>` : cur ? `<span class="pill">${tx('current')}</span>` : `<button class="btn sm" data-act="job" data-arg="${j.id}" ${av ? '' : 'disabled'}>${tx('choose')}</button>`}
          </li>`;
        }).join('')}</ul>
      </div>
      <div class="card wide">
        <h2>${tx('courses')}</h2>
        <ul class="opts">${COURSES.map((c) => {
          const done = s.courses.includes(c.id);
          const now = s.studying?.id === c.id;
          return `<li class="${done ? 'cur' : ''}">
            <div><b>${esc(c.name[L()])}</b><span class="muted small">${esc(c.desc[L()])} · ${m(c.cost, 0)} · ${c.days} ${tx('days')}</span></div>
            ${done ? `<span class="pill">${tx('done')}</span>` : now ? `<span class="pill">${tx('studying')}</span>` : `<button class="btn sm" data-act="course" data-arg="${c.id}" ${s.studying || s.cash < c.cost ? 'disabled' : ''}>${tx('start')}</button>`}
          </li>`;
        }).join('')}</ul>
      </div>
    </section>`;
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
      ${EXPENSE_CATS.map((cat) => {
        const cur = expenseOpt(s, cat).id;
        return `<div class="card"><h2>${esc(EXPENSES[cat].name[L()])}</h2><ul class="opts">${EXPENSES[cat].options.map((o) => {
          const need = o.item && !s.owned.includes(o.item.id);
          return `<li class="${o.id === cur ? 'cur' : ''}">
            <div><b>${esc(o.name[L()])}</b><span class="muted small">${m(o.cost, 0)}/${tx('week').toLowerCase()} · ${esc(o.note[L()])}</span></div>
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
    if (ui.toast) out += `<div class="toast ${ui.toast.bad ? 'bad' : ''}" role="status">${esc(ui.toast.text)}</div>`;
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
    if (ui.settings) {
      out += `<div class="overlay"><div class="modal" role="dialog" aria-modal="true">
        <h2>${tx('settings')}</h2>
        <div class="kv"><span>${tx('language')}</span><span class="btns">
          <button class="btn sm ${L() === 'es' ? '' : 'ghost'}" data-act="lang" data-arg="es">Español</button>
          <button class="btn sm ${L() === 'en' ? '' : 'ghost'}" data-act="lang" data-arg="en">English</button></span></div>
        <div class="kv"><span>${tx('eduMode')}</span><button class="btn sm ${s.settings.edu ? '' : 'ghost'}" data-act="edu">${tx(s.settings.edu ? 'on' : 'off')}</button></div>
        ${ui.confirmNew ? `<p class="neg">${tx('newGameConfirm')}</p><div class="btns">
            <button class="btn danger" data-act="newGame">${tx('yesDelete')}</button>
            <button class="btn ghost" data-act="cancelNew">${tx('cancel')}</button></div>`
          : `<button class="btn ghost" data-act="askNew">${tx('newGame')}</button>`}
        <p class="muted small">${tx('disclaimer')} · v0.1 · LM3Games</p>
        <button class="btn" data-act="closeSettings">${tx('close')}</button>
      </div></div>`;
    }
    return out;
  }

  document.documentElement.lang = s.settings.lang;
  render();
  requestAnimationFrame(frame);
  // Para pruebas desde la consola.
  (window as unknown as { bullrun: () => GameState }).bullrun = () => s;
  return () => s;
}
