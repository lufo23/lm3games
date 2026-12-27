// Un robot juega turnos completos: recoge, maneja, entrega, conversa con clientes y policías y compra en el taller.
// Uso: npm run build && npm test -- [días] [legal|tramposo|acrobata] [carpeta de capturas]   (necesita playwright)
// Con "paseo" en lugar del estilo, recorre los 6 lugares en Manejar libre.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const days = +(process.argv[2] ?? 2), style = process.argv[3] ?? 'legal', shots = process.argv[4];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
await p.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)) + '#test'); await p.waitForFunction('window.toque');
await p.evaluate((style) => {
  const g = toque.game, K = g.keys, m = g.moto, ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  window.pol = {}; const up = g.police.update.bind(g.police); g.police.update = (...a) => { const r = up(...a); if (r) pol[r] = (pol[r] ?? 0) + 1; return r; };
  const rt = g.rate.bind(g);
  window.bot = { st: [],
    t: 0, still: 0, back: 0, resc: 0, falls: 0, log: { police: 0, notes: [] }, wasFall: false,
    s(x) { toque.step(x); this.t += x; },
    /** Avanza hasta que cambie algo que mirar: conversación, tarjeta o max segundos. */
    run(max) {
      const t0 = this.t;
      while (this.t - t0 < max) {
        if (g.state === 'talk') return 'talk'; if (g.state === 'card') return 'card';
        if (g.offers.length) g.accept(g.offers[0]);
        const go = g.goal(); K.clear();
        if (go) {
          const P = g.path, v = m.speed, d = Math.hypot(go.x - m.pos.x, go.z - m.pos.z); let q = [go.x, go.z], left = 5 + Math.abs(v) * 0.42;
          for (let i = 1; i < P.length; i++) { const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) || 0.01; if (left < L) { const k = left / L, dx = (P[i][0] - P[i - 1][0]) / L, dz = (P[i][1] - P[i - 1][1]) / L, o = i < P.length - 1 ? Math.min(toque.lane(...P[i - 1]), toque.lane(...P[i])) : 0; q = [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k - dz * o, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k + dx * o]; break; } left -= L; }
          const e = ang(Math.atan2(q[0] - m.pos.x, q[1] - m.pos.z) - m.h), max = d < 9 ? 3.4 : Math.abs(e) > 0.45 ? 5 : style === 'legal' ? 12.5 : 30;
          const ahead = g.traffic.cars.some((t) => { const dx = t.x - m.pos.x, dz = t.z - m.pos.z, f = dx * Math.sin(m.h) + dz * Math.cos(m.h), l = dx * Math.cos(m.h) - dz * Math.sin(m.h); return f > 0 && f < 3 + t.k.L / 2 + v * 0.7 && Math.abs(l) < 0.6 + t.k.W / 2; });
          // El legal respeta la roja
          let red = false; if (style === 'legal') { const ns = Math.abs(Math.cos(m.h)) > 0.7, a = ns ? m.pos.z : m.pos.x, RX = [-96, -32, 32, 96, 160, 224, 288], RZ = [-160, -96, -32, 32, 96, 160], s = Math.sign(ns ? Math.cos(m.h) : Math.sin(m.h)); for (const r of ns ? RZ : RX) { const l = (r - a) * s; if (Math.hypot(m.pos.x + 32, m.pos.z + 32) > 40 && l > 7 && l < 9 + v * 0.8 && ((g.clock + (ns ? 0 : 8)) % 16) >= 7.4) { red = true; } } }
          if (this.back > 0) { this.back -= 0.04; K.add('KeyS'); K.add(e > 0 ? 'KeyD' : 'KeyA'); }
          else { if (Math.abs(e) > 0.06) K.add(e > 0 ? 'KeyA' : 'KeyD'); if (red || ahead) { if (v > 0.3) K.add('KeyS'); } else if (v < max) K.add('KeyW'); else if (v > max + 1) K.add('KeyS'); }
          this.still = Math.abs(v) < 0.4 && !red && this.back <= 0 && !m.fall ? this.still + 0.04 : 0; if (this.still > 6 || (this.still > 2.5 && !ahead)) { this.back = 1.1; this.still = 0; this.resc++; }
          if (style === 'acrobata' && Math.abs(e) < 0.2 && d > 25 && (m.air ? m.hop > 0.9 || m.vy > 0 : v > 6 && m.wheelie + m.wv * 0.25 < 0.75)) K.add('Space');
          if (style === 'tramposo' && g.order?.got && m.boost <= 0 && g.order.t > 4 && g.order.bites < 2 && !g.watcher()) g.onKey('KeyC');
        }
        this.s(0.04); if (m.fall > 0 && !this.wasFall) this.falls++; this.wasFall = m.fall > 0; if (m.pos.x < -125 || m.pos.x > 310 || Math.abs(m.pos.z) > 180) throw Error('Salió del mapa');
      }
      return 'time';
    },
  };
  g.rate = (n) => { bot.st.push(n); rt(n); };
}, style);
let n = 0; const seen = new Set(), snap = async (k) => { if (!shots || seen.has(k)) return; seen.add(k); await p.evaluate(() => { toque.step(0.7); toque.render(); }); await p.screenshot({ path: `${shots}/${style}-${String(++n).padStart(2, '0')}-${k}.jpg`, type: 'jpeg' }); };
try {
  if (style === 'paseo') {
    await p.click('.title .go'); await p.click('.card .go'); await p.click('.cel .libre');
    for (let i = 0; i < 6; i++) {
      const r = await p.evaluate((i) => { const g = toque.game, t0 = bot.t, c = g.save.cash; g.pause(true); [...document.querySelectorAll('.app')].find((a) => /Zonas/.test(a.textContent)).click(); const b = document.querySelectorAll('.cuerpo .grid button')[i], name = b.textContent; b.click(); while (g.dest && bot.t - t0 < 240) { if (g.state !== 'ride' || g.order || g.offers.length) throw Error('El paseo se interrumpió: ' + g.state); bot.run(1); } return { name, ok: !g.dest, s: Math.round(bot.t - t0), cash: g.save.cash - c, hour: g.hour }; }, i);
      console.log(`paseo: ${r.name}, ${r.s} s, dinero ${r.cash.toFixed(1)}, turno en ${r.hour} h`); if (!r.ok || r.hour !== 12) throw Error('No llegó a ' + r.name); await snap('lugar' + i);
    }
    if (errors.length) throw Error(errors.join('; ')); console.log('OK'); await b.close(); process.exit(0);
  }
  await snap('inicio'); await p.click('.title .go'); await p.click('.card .go'); await snap('celular'); await p.click('.cel .trabajar');
  for (let d = 1; d <= days; d++) {
    const t0 = await p.evaluate(() => bot.t); let steps = 0;
    while (true) {
      const r = await p.evaluate((x) => bot.run(x), steps < 2 ? 5 : 60); steps++; if (r === 'card') break; if (r === 'time') { await snap('ruta' + Math.min(steps, 4)); if (await p.evaluate(() => bot.t) - t0 > 900) throw Error('El turno no termina: ' + JSON.stringify(await p.evaluate(() => ({ goal: toque.game.goal(), pos: toque.game.moto.pos, h: toque.game.moto.h, path: toque.game.path, st: toque.game.order && toque.game.order.t })))); continue; }
      const who = await p.textContent('.talk .who small'), txt = await p.textContent('.talk .who span'); await snap(who.startsWith('Policía') ? 'policia' : 'cliente-' + (seen.size % 5)); await p.evaluate((w) => { if (w.startsWith('Policía')) bot.log.police++; else if (/Pedido|Pocas|pagó|Papeleta|justo|Aceptaba|salvó|comió|honesto|Honestidad/.test(w)) bot.log.notes.push(w); }, who);
      const opts = p.locator('.talk .ops button:not(:disabled)'), c = await opts.count(); if (!c) throw Error('Sin opciones: ' + who + ' / ' + txt); await opts.nth(style === 'legal' ? 0 : Math.floor(Math.random() * c)).click(); await p.evaluate(() => bot.s(0.2));
    }
    await snap('resumen'); const r = await p.evaluate(() => ({ s: { ...toque.game.save, tips: 0 }, day: toque.game.day, t: bot.t, falls: bot.falls, resc: bot.resc, pol: bot.log.police, lost: toque.game.lost, st: (bot.st.splice(0).join('') || '-') }));
    console.log(`${style} día ${d}: ${Math.round(r.t - t0)} s, pedidos ${r.day.orders}, bruto ${r.day.gross.toFixed(1)}, rojas ${r.day.reds}, estrellas/pedido ${r.st}, mordidas ${r.day.bites}, descubierto ${r.day.refunds}, coimas ${r.day.bribes}, piruetas ${r.day.tricks.toFixed(1)}, perdidos ${r.lost}, policía ${r.pol}, caídas ${r.falls}, atascos ${r.resc}, caja ${r.s.cash.toFixed(1)}, estrellas ${r.s.stars.toFixed(1)}, moto ${r.s.moto}, maleta ${r.s.bag}, retos ${r.s.rec.retos}, nivel ${r.s.nivel}`);
    if (await p.locator('.card .ko').count()) { console.log('  Perdió el turno'); await p.locator('.card .alt').click(); } else await p.click('.card .go'); await snap('taller'); const buy = p.locator('.it:not(:disabled)', { hasText: 'S/' }); if (await buy.count()) await buy.first().click(); await p.locator('.card > .go').click(); await p.waitForTimeout(1700);
  }
  console.log('Persecuciones:', JSON.stringify(await p.evaluate(() => pol))); console.log([...new Set(await p.evaluate(() => bot.log.notes))].slice(0, 12).join(' | ')); if (errors.length) throw Error(errors.join('; ')); console.log('OK');
} catch (e) { console.log('FALLO:', e.message, errors.join('; ')); seen.delete('fallo'); await snap('fallo'); process.exitCode = 1; }
await b.close();
