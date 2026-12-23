// Un robot juega días completos con las teclas: sale de casa, maneja, trabaja, vuelve, compra y duerme.
// Uso: npm run build && npm test   (necesita playwright instalado)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const days = +(process.argv[2] ?? 3), shots = process.argv[3];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; p.on('pageerror', (e) => errors.push(e.message));
await p.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)) + '#test');
await p.waitForFunction('window.bull'); await p.click('.title .go');
await p.evaluate(() => {
  const g = bull.game, K = g.keys, ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  window.bot = {
    t: 0, crashes: 0, resc: 0, s(x) { bull.step(x); this.t += x; },
    walk(pts, r = 0.6) { for (const [x, z] of pts) { let n = 0; while (Math.hypot(g.pos.x - x, g.pos.z - z) > r) { g.yaw = Math.atan2(x - g.pos.x, z - g.pos.z); g.mouseT = 0; K.add('KeyW'); this.s(0.04); if (++n > 1200) { K.clear(); throw Error(`Atascado a pie en ${g.pos.x.toFixed(1)},${g.pos.z.toFixed(1)} yendo a ${x.toFixed(1)},${z.toFixed(1)}`); } } } K.clear(); this.s(0.3); },
    drive() {
      let still = 0, back = 0; const t0 = this.t;
      while (true) {
        const go = g.goal(), c = g.car, d = Math.hypot(go.x - c.pos.x, go.z - c.pos.z);
        if (d < 2.4) { K.clear(); K.add('Space'); if (Math.abs(c.speed) < 1) break; this.s(0.04); continue; }
        // Punto a 8 m sobre la ruta, en el carril derecho
        const P = g.path; let q = [go.x, go.z], left = 7 + Math.abs(c.speed) * 0.35, px = c.pos.x, pz = c.pos.z;
        for (let i = 1; i < P.length; i++) { const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (left < L) { const k = left / L, dx = (P[i][0] - P[i - 1][0]) / L, dz = (P[i][1] - P[i - 1][1]) / L, o = i < P.length - 1 ? 3 : 0; q = [P[i - 1][0] + dx * left - dz * o, P[i - 1][1] + dz * left + dx * o]; break; } left -= L; }
        const e = ang(Math.atan2(q[0] - px, q[1] - pz) - c.h), v = c.speed; K.clear();
        const max = d < 14 ? 3.5 : Math.abs(e) > 0.3 ? 5 : 12;
        const ahead = g.traffic.cars.some((t) => { const dx = t.x - px, dz = t.z - pz, f = dx * Math.sin(c.h) + dz * Math.cos(c.h), l = dx * Math.cos(c.h) - dz * Math.sin(c.h); return f > 0 && f < 5 + v * 0.8 && Math.abs(l) < 1.9; });
        if (back > 0) { back -= 0.04; K.add('KeyS'); K.add(e > 0 ? 'KeyD' : 'KeyA'); }
        else { if (Math.abs(e) > 0.05) K.add(e > 0 ? 'KeyA' : 'KeyD'); if (!ahead && v < max) K.add('KeyW'); else if (v > max + 1 || (ahead && v > 0.3)) K.add('KeyS'); }
        this.s(0.04); if (g.car.impact > 2.2) this.crashes++;
        still = Math.abs(c.speed) < 0.4 && back <= 0 ? still + 0.04 : 0; if (still > 3 && !ahead) { back = 1.2; still = 0; } if (still > 12) { back = 1.5; still = 0; }
        if (this.t - t0 > 240) throw Error(`No llegó en auto: ${c.pos.x.toFixed(1)},${c.pos.z.toFixed(1)} rumbo ${c.h.toFixed(2)} v ${c.speed.toFixed(1)} adelante ${ahead} meta ${go.a} teclas ${[...K]} ruta ${JSON.stringify(P)}`);
      }
      K.clear(); this.s(0.5);
    },
    key(k) { this.s(0.04); g.onKey(k); this.s(0.3); },
    state: () => ({ state: g.state, prompt: g.hud.prompt.hidden ? '' : g.hud.prompt.children[1].textContent, cash: g.save.cash, hour: +g.save.hour.toFixed(2), day: g.save.day, goal: g.hud.goal.children[0].textContent }),
  };
});
let nShot = 0; const snap = async (n) => { if (!shots) return; await p.evaluate(() => bull.render()); await p.screenshot({ path: `${shots}/bot${++nShot}-${n}.jpg`, type: 'jpeg' }); };
const run = (f, a) => p.evaluate(f, a);
const must = (c, m) => { if (!c) throw Error(m); };
const buys = [['Jardín', 1], ['Paredes', 3], ['Techo', 1], ['Cerco', 1], ['Segundo piso', 1], ['Piscina', 1]];
let bi = 0;
try {
  for (let d = 1; d <= days; d++) {
    const t0 = await run(() => bot.t);
    await run(() => { bot.walk([[-60, -52.9], [-57.9, -52.5], [-57.9, -48], [-57.9, -43], [-51, -43]]); const c = bull.game.car.pos; bot.walk([[c.x - 1.9, c.z]], 0.7); });
    let s = await run(() => bot.state()); must(s.prompt === 'Subir al auto', 'Sin aviso del auto: ' + JSON.stringify(s));
    await run(() => { bot.key('KeyE'); bot.s(0.4); }); await snap('sale'); await run(() => bot.drive()); await snap('llega');
    await run(() => bot.key('KeyE')); s = await run(() => bot.state()); must(s.state === 'walk', 'No bajó del auto');
    const arrive = s.hour, tA = await run(() => bot.t);
    await run(() => { const o = bull.game.office, w = (x, z) => { const q = o.toWorld(x, z); return [q.x, q.z]; }; bot.walk([[43, bull.game.pos.z], [43, 50.9], [47.5, 52], w(0, 10.5), w(0, 6), w(-1.6, -1.8), w(-1.8, -4.8), w(-5, -4.8)]); });
    s = await run(() => bot.state()); must(s.prompt === 'Empezar a trabajar', 'Sin aviso de trabajo: ' + JSON.stringify(s)); await snap('oficina');
    const miss = d === 2; await run((miss) => { bot.key('KeyE'); const g = bull.game; for (let i = 0; i < 6; i++) { bot.s(1.6); bot.s(5); g.onKey('Digit' + (((miss && i < 2 ? 1 : 0) + g.work.current.a) % 4 + 1)); bot.s(miss && i < 2 ? 4.8 : 3.4); } }, miss);
    await snap('pago'); await p.click('.card .go'); await p.waitForTimeout(700); await run(() => bot.s(1)); await p.waitForTimeout(1500);
    s = await run(() => bot.state()); must(s.cash > 0, 'No cobró'); const cash = s.cash;
    await run(() => { const g = bull.game, o = g.office, w = (x, z) => { const q = o.toWorld(x, z); return [q.x, q.z]; }; bot.walk([w(-1.8, -4.6), w(-1.6, -1.8), w(0, 6), w(0, 10.5), [47.5, 52], [43, 50.9]]); const c = g.car.pos; bot.walk([[c.x - 2.6, c.z + 0.8]], 0.9); });
    s = await run(() => bot.state()); must(s.prompt === 'Subir al auto', 'Sin auto al salir: ' + JSON.stringify(s)); await run(() => bot.key('KeyE'));
    // Retrocede para salir del estacionamiento
    await run(() => { const g = bull.game; g.keys.add('KeyS'); bot.s(2.6); g.keys.clear(); bot.drive(); }); await snap('casa'); await run(() => bot.key('KeyE'));
    await run(() => bot.walk([[-51, -39.6], [-54.6, -39.7]])); s = await run(() => bot.state()); must(s.prompt === 'Cambiar la fachada', 'Sin buzón: ' + JSON.stringify(s));
    await run(() => bot.key('KeyE')); let bought = '';
    while (bi < buys.length) { const [tab, i] = buys[bi]; await p.click(`.fac .tabs button:text-is("${tab}")`); await p.click(`.fac .opts button:nth-child(${i + 1})`); if (await p.isDisabled('.fac .go')) break; await p.click('.fac .go'); bought += tab + ' '; bi++; }
    await run(() => bot.s(3)); await snap('fachada'); await p.click('.fac .hd button');
    await run(() => bot.walk([[-57.9, -40.5], [-57.9, -45], [-57.9, -49], [-57.9, -52.5], [-58.6, -55.6], [-59.6, -56.3]]));
    s = await run(() => bot.state()); must(s.prompt === 'Invertir en la PC', 'Sin PC: ' + JSON.stringify(s)); await run(() => bot.key('KeyE')); await run(() => bot.s(1));
    const put = async (name, label) => { const r = p.locator('.pc .list button', { hasText: name }); if (!(await r.count())) return false; await r.click(); const q = p.locator('.pc .side .row').first().locator('button', { hasText: label }); if (await q.isDisabled()) return false; await q.click(); return true; };
    let inv = ''; for (const [n, l] of d < 3 ? [['Cuenta de ahorro', 'Todo']] : d === 3 ? [['Cuenta de ahorro', '$100']] : [['Fondo', '$100'], ['Café Estrellita', '$20'], ['Plazo fijo', '$20']]) if (await put(n, l)) inv += n + ' ';
    await snap('pc'); await p.click('.pc .hd button'); must((await run(() => bot.state())).state === 'walk', 'No cerró la PC');
    await run(() => bot.walk([[-61.2, -55.7]]));
    s = await run(() => bot.state()); must(s.prompt === 'Dormir', 'Sin cama: ' + JSON.stringify(s)); await run(() => { bot.key('KeyE'); bot.s(1); }); await p.waitForTimeout(3300); if (await p.locator('.card .go').count()) { await snap('amanece'); await p.click('.card .go'); } await run(() => bot.s(0.3));
    const e = await run(() => ({ ...bot.state(), t: bot.t, crashes: bot.crashes })); must(e.day === d + 1, 'No amaneció');
    console.log(`Día ${d}: ${Math.round(e.t - t0)} s de juego, llegó a las ${arrive} (${Math.round(tA - t0)} s), cobró hasta $${cash}, compró: ${bought || 'nada'}, invirtió: ${inv || 'nada'} (total ${await run(() => { const m = bull.game.save.market; return Math.round(m.ahorro + m.term.reduce((a, t) => a + t.amount, 0) + Object.keys(m.units).reduce((a, k) => a + m.units[k] * m.price[k], 0)); })}), choques ${e.crashes}`);
  }
  must(!errors.length, errors.join('; ')); console.log('OK');
} catch (e) { console.log('FALLO:', e.message, errors.join('; ')); await snap('fallo'); process.exitCode = 1; }
await b.close();
