// Une todo: mundo, personaje, auto, cámara, trabajo, fachada y día a día.
import * as THREE from 'three';
import { rng, type Box } from '../world/builder';
import { signTex, windTime } from '../world/materials';
import { buildCity, groundY, HOME, HOME_PARK, lampGlow, OFFICE_PARK, onRoad, ROADS, route, type City } from '../world/city';
import { Home, HOUSE } from '../world/house';
import { DESK, Office, OFFICE } from '../world/office';
import { Sky } from '../world/sky';
import { circleBox, PlayerCar } from '../actors/car';
import { Character, HAIRS, randomLook, SKINS } from '../actors/character';
import { Knock, Peds, ShopClues, Skids, Traffic } from '../actors/life';
import { el, Hud, money } from '../ui/hud';
import { engineSound, seaSound, setMusicMode, setSteps, setVolumes, sfx, unlock } from '../ui/audio';
import { ANSWERS, CLIENTS, rankOf, type Client } from './clients';
import { CATS, styleOf, type Cat, type Facade } from './facade';
import { canCompanies, coOf, invested, nameOf, newClues, overnight, surprise } from './market';
import { openMarket, pct } from '../ui/market';
import { CARS, modelOf, PAINT_PRICE, PAINTS, RESALE, stats, tradeIn, UPGRADES, type MyCar } from './cars';
import { DELIVERIES, MEDALS, newDelivery, PICKUPS, RACE, RACE_START, type Gig, type Spot } from './street';
import { fresh, load, LOOKS, store, type Save } from './state';

type State = 'title' | 'walk' | 'drive' | 'facade' | 'work' | 'busy' | 'modal' | 'pc' | 'shop';
const PC = { x: HOME.x - 0.6, z: HOME.z - 2.65 };
const DEALER = { x: -39.9, z: 84.3 };
const MAILBOX = { x: -55.9, z: -40.4 };
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Game {
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(58, 1, 0.12, 1100);
  renderer: THREE.WebGLRenderer;
  save: Save;
  state: State = 'title';
  hud = new Hud();
  hero: Character;
  car = new PlayerCar('hatch', '#c9604a', true);
  private demo = new PlayerCar('sport', '#ffcf4a', false); private gig?: Gig; private gigCool = 0;
  pos = new THREE.Vector3();
  heading = 0;
  yaw = 0; pitch = 0.16;
  private city: City; private sky: Sky; private home = new Home(HOME.x, HOME.z); private office = new Office();
  private traffic = new Traffic(10); private peds = new Peds(14); private clues = new ShopClues(); private skids = new Skids(); private knock: Knock; private glow: ReturnType<typeof lampGlow>;
  private staff: Character[] = [];
  private inLight = new THREE.PointLight('#ffe2b8', 0, 13, 1.4);
  private beam = new THREE.SpotLight('#fff1cf', 0, 36, 0.55, 0.7, 1.1);
  private marker = new THREE.Group(); private arrows: THREE.InstancedMesh;
  private boxes: Box[] = []; private near: Box[] = [];
  private keys = new Set<string>(); private pressed = new Set<string>();
  private dist = 4.2; private camPos = new THREE.Vector3(); private look = new THREE.Vector3();
  private vy = 0; private airborne = false; private move = 0;
  private mouseT = 9; private dragging = false; private shake = 0; private fov = 58;
  private path: [number, number][] = []; private pathT = 0; private mapT = 0; private clock = 0;
  private confetti: { m: THREE.InstancedMesh; p: THREE.Vector3[]; v: THREE.Vector3[]; t: number };
  private paused = false; private panel?: HTMLElement; private action: (() => void) | null = null;
  private res = 1; private frames: number[] = [];
  private work?: Work; private crashT = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.scene.fog = new THREE.Fog('#cfeaf7', 110, 620);
    const saved = load(); this.save = saved ?? fresh();
    this.sky = new Sky(this.scene, this.renderer);
    this.city = buildCity(this.scene);
    this.knock = new Knock(this.city.bins); this.glow = lampGlow(this.city.lamps);
    this.hero = new Character(this.save.look); this.hero.onStep = () => sfx('step');
    this.scene.add(this.home.group, this.office.group, this.traffic.group, this.peds.group, this.clues.group, this.skids.group, this.knock.group, this.glow.group, this.hero.root, this.car.root, this.demo.root, this.inLight, this.beam, this.beam.target);
    this.office.seats.forEach(([x, z, ry], i) => { const c = new Character(randomLook(rng(i * 17 + 3), true)); const p = this.office.toWorld(x, z); c.root.position.copy(p); c.root.rotation.y = OFFICE.ry + ry; c.mode = i ? 'type' : 'talk'; this.scene.add(c.root); this.staff.push(c); });

    // Marcador flotante del siguiente objetivo
    const gem = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 4), new THREE.MeshBasicMaterial({ color: '#7df0b2', toneMapped: false })); gem.rotation.x = Math.PI;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 32), new THREE.MeshBasicMaterial({ color: '#7df0b2', transparent: true, opacity: 0.8, side: THREE.DoubleSide, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
    this.marker.add(gem, ring); this.scene.add(this.marker);
    // Avisos en la calle: repartos y carrera
    for (const [q, t, c] of [...PICKUPS.map((k) => [k, 'Repartos', '#ffcf4a'] as const), [RACE_START, 'Carrera', '#ff8f7a'] as const]) {
      const o = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.45, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, toneMapped: false })); o.rotation.x = -Math.PI / 2; o.position.set(q.x, -0.06, q.z);
      const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(t, c, '#10281f', 256, 64), toneMapped: false })); l.scale.set(3, 0.75, 1); l.position.set(q.x, 3.6, q.z); this.scene.add(o, l);
    }
    const ar = new THREE.Shape(); ar.moveTo(0, 0.9); ar.lineTo(0.85, -0.1); ar.lineTo(0.85, -0.75); ar.lineTo(0, 0.2); ar.lineTo(-0.85, -0.75); ar.lineTo(-0.85, -0.1);
    const ag = new THREE.ShapeGeometry(ar); ag.rotateX(Math.PI / 2); // la punta queda hacia +z
    this.arrows = new THREE.InstancedMesh(ag, new THREE.MeshBasicMaterial({ color: '#7df0b2', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), 26); this.arrows.frustumCulled = false; this.arrows.renderOrder = 1; this.scene.add(this.arrows);
    const N = 130, cm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.14, 0.09), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), N), cc = new THREE.Color();
    for (let i = 0; i < N; i++) cm.setColorAt(i, cc.set(['#ffcf4a', '#7df0b2', '#ff6b5e', '#6fc3ff', '#ffffff'][i % 5])); cm.visible = false; cm.frustumCulled = false; this.scene.add(cm);
    this.confetti = { m: cm, p: Array.from({ length: N }, () => new THREE.Vector3()), v: Array.from({ length: N }, () => new THREE.Vector3()), t: 0 };

    this.demo.place(DEALER.x, DEALER.z, 0, 0); this.city.colliders.push({ x0: DEALER.x - 0.95, x1: DEALER.x + 0.95, z0: DEALER.z - 2.1, z1: DEALER.z + 2.1, y0: 0, y1: 1.2, cam: false }); this.fitCar();
    this.applyFacade(this.save.facade); this.hud.bakeMap(this.boxes);
    this.resetCar(); this.wake(); this.sky.set(this.save.hour); this.applyPrefs(); this.listen(canvas); this.title(!!saved);
    this.resize(); addEventListener('resize', () => this.resize());
  }

  // ---------- Entradas ----------
  private listen(cv: HTMLCanvasElement) {
    const typing = (e: Event) => (e.target as HTMLElement).tagName === 'INPUT';
    addEventListener('keydown', (e) => {
      if (typing(e) || e.ctrlKey || e.metaKey) return; unlock();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.playing) e.preventDefault();
      if (!e.repeat) { this.keys.add(e.code); this.pressed.add(e.code); this.onKey(e.code); }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.dragging = false; });
    addEventListener('pointerdown', () => unlock());
    cv.addEventListener('pointerdown', (e) => { if (!this.playing) return; this.dragging = true; cv.focus(); try { if (e.pointerType === 'mouse') { const p = cv.requestPointerLock?.() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } } catch { /* sin captura: se arrastra */ } });
    addEventListener('pointerup', () => (this.dragging = false));
    addEventListener('pointermove', (e) => { if (!this.playing || !(this.dragging || document.pointerLockElement)) return; const k = 0.35 + this.save.sens * 0.013; this.yaw -= e.movementX * 0.0032 * k; this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * 0.0026 * k, -0.35, 1.1); this.mouseT = 0; });
  }
  private get playing() { return (this.state === 'walk' || this.state === 'drive') && !this.paused; }
  private onKey(k: string) {
    if (k === 'Escape' || k === 'KeyP') { if (this.state === 'facade') this.closeFacade(); else if (this.state === 'shop') this.closeShop(); else if (this.state === 'pc') this.panel?.querySelector<HTMLButtonElement>('.hd button')?.click(); else if (this.state === 'walk' || this.state === 'drive') this.pause(!this.paused); return; }
    if (this.work && /^(Digit|Numpad)[1-4]$/.test(k)) this.work.answer(+k.slice(-1) - 1);
    if (!this.playing) return;
    if (k === 'KeyF' && this.state === 'drive') { this.exitCar(); return; }
    if (k === 'KeyE' || k === 'KeyF') this.action?.(); if (k === 'KeyX' && this.gig) this.endGig('Lo dejaste');
    if (this.state === 'drive') { if (k === 'KeyH') sfx('honk'); if (k === 'KeyR') this.rescue(); }
  }
  private axis(a: string[], b: string[]) { return (a.some((k) => this.keys.has(k)) ? 1 : 0) - (b.some((k) => this.keys.has(k)) ? 1 : 0); }

  // ---------- Pantallas ----------
  private title(has: boolean) {
    this.state = 'title'; this.hud.visible(false); setMusicMode('title'); const look = this.save.look;
    const p = el('div', 'title'), box = el('div', '', `<h1>BULL RUN<em>3D</em></h1><p>Sal de tu casa, maneja a la oficina, asesora clientes y arregla tu fachada.</p>`, p);
    if (has) { const b = el('button', 'go', 'Continuar', box); b.style.justifySelf = 'start'; b.onclick = () => this.start(p); }
    const pick = el('div', 'row', '', box), sk = el('div', 'row', '', box), hr = el('div', 'row', '', box);
    const draw = () => {
      pick.innerHTML = sk.innerHTML = hr.innerHTML = '';
      for (const [k, n] of [['m', 'Hombre'], ['f', 'Mujer']] as const) { const b = el('button', 'alt' + (look.body === k ? ' on' : ''), n, pick); b.onclick = () => { Object.assign(look, LOOKS[k], { skin: look.skin, hair: look.hair }); this.hero.setLook(look); draw(); }; }
      const sw = (row: HTMLElement, cols: string[], key: 'skin' | 'hair', label: string) => cols.forEach((c, i) => { const b = el('button', 'sw' + (look[key] === c ? ' on' : ''), '', row); b.style.backgroundColor = c; b.ariaLabel = `${label} ${i + 1}`; b.onclick = () => { look[key] = c; this.hero.setLook(look); draw(); }; });
      sw(sk, SKINS, 'skin', 'Tono de piel'); sw(hr, HAIRS, 'hair', 'Color de cabello');
    };
    draw();
    const n = el('button', has ? 'alt' : 'go', has ? 'Empezar de cero' : 'Jugar', box); n.style.justifySelf = 'start';
    n.onclick = () => { if (has && n.dataset.ok !== '1') { n.dataset.ok = '1'; n.textContent = 'Toca otra vez para borrar tu partida'; return; } const { quality, music, sfx: fx, steps, sens, assist } = this.save; this.save = { ...fresh(look), quality, music, sfx: fx, steps, sens, assist }; this.fitCar(); this.applyFacade(this.save.facade); this.start(p); };
    if (matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches) el('p', 'tip', 'Esta prueba necesita teclado: ábrela en tu PC o laptop.', box);
  }
  private start(p: HTMLElement) {
    unlock(); sfx('success'); setMusicMode('game'); p.remove(); this.hud.visible(true); this.resetCar(); this.wake(); this.sky.set(this.save.hour); this.state = 'walk'; store(this.save);
    this.hud.toast(this.save.day === 1 && !this.save.worked ? 'Primer día en LM3 Capital. Llega antes de las 9:30 y ganas $20 extra.' : `Día ${this.save.day}. ¡Buenos días!`, 5);
    this.openShops();
    if (this.save.worked) { this.pos.set(HOME.x + 1.1, 0, HOME.z + 1.5); }
  }
  private card(html: string) { this.panel?.remove(); if (document.pointerLockElement) document.exitPointerLock(); this.panel = el('div', 'card', html); return this.panel; }
  private pause(on: boolean) {
    this.paused = on; if (!on) { this.panel?.remove(); this.panel = undefined; store(this.save); return; }
    this.keys.clear(); const c = this.card('<h2>Pausa</h2>'), s = this.save;
    const go = el('button', 'go', 'Seguir jugando', c); go.onclick = () => this.pause(false); go.focus();
    const vol = (n: string, k: 'music' | 'sfx' | 'sens') => { const l = el('label', '', `<span>${n}</span>`, c), i = el('input', '', '', l); i.type = 'range'; i.min = '0'; i.max = '100'; i.value = String(s[k]); i.oninput = () => { s[k] = +i.value; this.applyPrefs(); }; };
    vol('Música', 'music'); vol('Sonidos', 'sfx'); vol('Mouse', 'sens');
    const as = el('div', 'row', '<span>Volante</span>', c), ab = [true, false].map((v) => { const b = el('button', 'alt', v ? 'Con ayuda' : 'Libre', as); b.onclick = () => { s.assist = v; ma(); }; return b; }), ma = () => ab.forEach((b, i) => b.classList.toggle('on', s.assist === !i)); ma();
    const st = el('div', 'row', '<span>Pasos</span>', c), sb = [true, false].map((v) => { const b = el('button', 'alt', v ? 'Con sonido' : 'En silencio', st); b.onclick = () => { s.steps = v; this.applyPrefs(); ms(); }; return b; }), ms = () => sb.forEach((b, i) => b.classList.toggle('on', s.steps === !i)); ms();
    const l = el('div', 'row', '<span>Gráficos</span>', c), qs = (['auto', 'baja', 'alta'] as const).map((q) => { const b = el('button', 'alt', q[0].toUpperCase() + q.slice(1), l); b.onclick = () => { s.quality = q; this.applyPrefs(); mark(); }; return [q, b] as const; }), mark = () => qs.forEach(([q, b]) => b.classList.toggle('on', q === s.quality)); mark();
    const r = el('button', 'alt', 'Volver a casa (si te quedaste atascado)', c); r.onclick = () => { this.leaveCarSilently(); this.resetCar(); this.wake(); this.pause(false); };
    const t = el('button', 'alt', 'Salir al inicio', c); t.onclick = () => { this.pause(false); this.leaveCarSilently(); this.wake(); this.title(true); };
  }
  private applyPrefs() {
    const s = this.save; setVolumes(s.music, s.sfx); setSteps(s.steps); this.res = s.quality === 'baja' ? 0.7 : 1;
    const size = s.quality === 'baja' ? 1024 : 2048, sh = this.sky.sun.shadow; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.map?.dispose(); sh.map = null; }
    this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight, cap = this.save.quality === 'alta' ? 2 : 1.25; this.renderer.setPixelRatio(Math.min(devicePixelRatio, cap) * this.res); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  // ---------- Mundo ----------
  private applyFacade(f: Facade) { this.home.set(styleOf(f)); this.boxes = [...this.city.colliders, ...this.office.colliders, ...this.home.colliders]; }
  private resetCar() { const p = this.save.worked && this.state !== 'title' && this.save.hour < 18 ? OFFICE_PARK : HOME_PARK; this.car.place(p.x, p.z, p.h, 0); }
  private wake() { this.pos.set(HOME.x - 2.4, 0, HOME.z - 1.6); this.heading = 0.75; this.yaw = 0.9; this.pitch = 0.2; this.dist = 2.4; this.hero.mode = 'idle'; this.hero.root.visible = true; this.camPos.copy(this.pos); }
  private leaveCarSilently() { this.gig = undefined; if (this.state === 'drive') { this.state = 'walk'; this.hero.root.visible = true; engineSound(false, 0, 0); this.hud.setSpeed(null); } }
  private rescue() {
    const c = this.car.pos; let bx = 0, bz = 0, bd = 1e9;
    for (const r of ROADS) for (const [x, z] of [[r, THREE.MathUtils.clamp(c.z, -80, 80)], [THREE.MathUtils.clamp(c.x, -80, 80), r]]) { const d = Math.hypot(x - c.x, z - c.z); if (d < bd) { bd = d; bx = x; bz = z; } }
    const vert = ROADS.includes(bx) && Math.abs(bz) <= 80; this.car.place(bx + (vert ? -3 : 0), bz + (vert ? 0 : 3), vert ? 0 : Math.PI / 2, -0.12); this.hud.toast('Auto de vuelta en la pista');
  }
  private pay(n: number) { this.save.cash += n; if (this.state !== 'facade') this.hud.float(n); sfx(n > 0 ? 'cash' : 'coin'); }

  /** Pone al auto el modelo, color y mejoras guardadas. */
  private fitCar(to = this.car, c: MyCar = this.save.car) { to.dress(c.type, c.color, c.type === 'hatch'); const q = stats(c); to.maxSpeed = q.max; to.acc = q.acc; to.grip = q.grip; to.stop = q.stop; }

  // ---------- Voltio Motors ----------
  private openShop() {
    const s = this.save; if (canCompanies(s.market) && s.market.clues.some((k) => k.id === 'voltio' && !k.good)) { this.hud.toast('Voltio Motors está cerrado hoy. Vuelve mañana.'); return; }
    this.state = 'shop'; this.car.root.visible = this.hero.root.visible = false; this.keys.clear(); this.hud.visible(false); this.hero.mode = 'idle'; if (document.pointerLockElement) document.exitPointerLock();
    const p = (this.panel = el('div', 'fac')); let pick: MyCar = { ...s.car };
    const show = () => this.fitCar(this.demo, pick);
    const draw = () => {
      p.innerHTML = ''; const hd = el('div', 'hd', '<h2>Voltio Motors</h2>', p), x = el('button', 'alt', 'Listo', hd); x.onclick = () => this.closeShop(); el('div', '', `Tienes <span class="num" style="font-size:22px;color:#7df0b2">${money(s.cash)}</span>`, p);
      const o = el('div', 'opts', '', p), mine = pick.type === s.car.type;
      for (const m of CARS) { if (!m.price && s.car.type !== 'hatch') continue; const b = el('button', 'car' + (pick.type === m.type ? ' on' : ''), `<span>${m.name}<br><small>${m.why}</small></span><b>${m.type === s.car.type ? 'Tuyo' : money(m.price)}</b>`, o); b.onclick = () => { pick = m.type === s.car.type ? { ...s.car } : { type: m.type, color: pick.color === s.car.color ? '#ffcf4a' : pick.color, motor: 0, tires: 0 }; sfx('click'); show(); draw(); }; }
      const q = stats(pick), bar = (n: string, v: number) => `<div class="stat"><span>${n}</span><i><u style="width:${Math.min(100, v * 100)}%"></u></i></div>`; el('div', '', bar('Velocidad', q.max / 31) + bar('Aceleración', q.acc / 17) + bar('Agarre', q.grip / 14.6), p);
      const cr = el('div', 'row', '', p); for (const c of PAINTS) { const b = el('button', 'sw' + (pick.color === c ? ' on' : ''), '', cr); b.style.backgroundColor = c; b.ariaLabel = 'Color ' + (PAINTS.indexOf(c) + 1); b.onclick = () => { pick.color = c; show(); draw(); }; }
      const act = (label: string, cost: number, fn: () => void) => { const b = el('button', 'go', label, p); b.disabled = cost > s.cash; b.onclick = () => { if (cost) this.pay(-cost); fn(); this.fitCar(); pick = { ...s.car }; show(); store(s); draw(); }; };
      if (!mine) {
        const back = tradeIn(s.car), cost = modelOf(pick.type).price - back; act(`Comprar por ${money(cost)}`, cost, () => { s.car = { ...pick }; sfx('achievement'); this.party(DEALER.x, 3, DEALER.z); });
        if (back) el('p', '', `Ya descontamos ${money(back)} por el tuyo.`, p); if (cost > s.cash) el('p', '', `Te faltan ${money(cost - s.cash)}.`, p);
        el('p', 'tip', `Ojo: un auto no es inversión. Apenas lo compras, vale ${Math.round(RESALE * 100)}% de lo que pagaste.`, p);
      } else {
        if (pick.color !== s.car.color) act(`Pintar por ${money(PAINT_PRICE)}`, PAINT_PRICE, () => { s.car.color = pick.color; });
        for (const k of ['motor', 'tires'] as const) { const u = UPGRADES[k], lv = s.car[k], r = el('div', 'up1', `<span>${u.name} ${lv}/3<small>${u.note}</small></span>`, p), b = el('button', 'alt', lv > 2 ? 'Al máximo' : money(u.cost[lv]), r); b.disabled = lv > 2 || u.cost[lv] > s.cash; b.onclick = () => { this.pay(-u.cost[lv]); s.car[k]++; sfx('good'); this.fitCar(); pick = { ...s.car }; show(); store(s); draw(); }; }
      }
    };
    show(); draw();
  }
  private closeShop() { this.panel?.remove(); this.panel = undefined; this.fitCar(this.demo, { type: 'sport', color: '#ffcf4a', motor: 0, tires: 0 }); this.car.root.visible = this.hero.root.visible = true; this.hud.visible(true); this.state = 'walk'; store(this.save); }

  // ---------- Repartos y carrera ----------
  private startDelivery(from: Spot) { const g = newDelivery(from, this.save.car.type === 'suv' ? 1.3 : 1); this.gig = g; this.save.gigs++; sfx('msg'); if (g.kind === 'reparto') this.hud.toast(`Lleva el pedido a ${g.to.name}. Si chocas fuerte, te descuentan.`, 4); }
  private startRace() { this.gig = { kind: 'carrera', i: 0, t: 0 }; sfx('bell'); this.hud.toast('¡Dale! Pasa por todos los aros verdes.', 3); }
  private endGig(text: string) { this.gig = undefined; this.gigCool = 1.5; this.hud.toast(text, 4.5); }
  private runGig(dt: number) {
    this.gigCool -= dt; const g = this.gig, s = this.save; if (!g) return; g.t += dt;
    const d = (x: number, z: number) => Math.hypot(this.pos.x - x, this.pos.z - z);
    if (g.kind === 'reparto') {
      if (g.t > g.limit + 25) { sfx('bad'); this.endGig('El pedido llegó frío y lo cancelaron.'); return; }
      if (d(g.to.x, g.to.z) < 4.5 && (this.state === 'walk' || Math.abs(this.car.speed) < 4)) {
        const late = g.t > g.limit, total = Math.max(5, Math.round(g.pay * (late ? 0.5 : 1) + (late ? 0 : (1 - g.t / g.limit) * 12) - g.hits * 3)); this.pay(total); s.earned += total; store(s);
        this.endGig(`${late ? 'Llegaste tarde: te pagan la mitad.' : g.hits ? 'Entregado, aunque un poco golpeado.' : 'Entrega perfecta.'} Te quedan ${DELIVERIES - s.gigs} repartos hoy.`);
      }
    } else {
      if (this.state !== 'drive') { this.endGig('Te bajaste: la carrera terminó.'); return; }
      const [x, z] = RACE[g.i]; if (d(x, z) < 9) { g.i++; sfx('coin'); if (g.i >= RACE.length) {
        const m = MEDALS.find((q) => g.t <= q.t), rec = !s.best || g.t < s.best; if (rec) s.best = g.t; let txt = `${g.t.toFixed(1)} s. ${m ? m.name + '.' : `Para bronce necesitas ${MEDALS[2].t} s.`}${rec ? ' ¡Tu mejor tiempo!' : ''}`;
        if (m && !s.raced) { s.raced = true; this.pay(m.prize); s.earned += m.prize; } else if (m) txt += ' El premio de hoy ya lo ganaste.'; if (m) { sfx('achievement'); this.party(this.pos.x, 3, this.pos.z); } store(s); this.endGig(txt);
      } }
    }
  }

  private enterCar() { this.state = 'drive'; this.hero.root.visible = false; sfx('door'); setTimeout(() => sfx('engine'), 250); this.yaw = this.car.h; this.mouseT = 9; this.dist = 7; }
  private exitCar() {
    const c = this.car; if (Math.abs(c.speed) > 2.5) { this.hud.toast('Frena antes de bajar'); return; }
    for (const [f, l] of [[0, 1.45], [0, -1.45], [-2.7, 0], [2.7, 0]]) {
      const x = c.pos.x + Math.sin(c.h) * f + Math.cos(c.h) * l, z = c.pos.z + Math.cos(c.h) * f - Math.sin(c.h) * l;
      if (this.boxes.some((b) => b.y1 > 0.3 && b.y0 < 1.5 && circleBox(x, z, 0.32, b))) continue;
      this.pos.set(x, groundY(x, z), z); this.heading = c.h; c.vel.set(0, 0); this.state = 'walk'; this.hero.root.visible = true; this.dist = 4.2; this.hud.setSpeed(null); engineSound(false, 0, 0); sfx('door'); return;
    }
    this.hud.toast('No hay espacio para abrir la puerta');
  }

  // ---------- Fachada ----------
  private openFacade() {
    this.state = 'facade'; this.hud.visible(false); if (document.pointerLockElement) document.exitPointerLock(); this.hero.mode = 'idle'; this.keys.clear();
    const s = this.save, draft: Facade = { ...s.facade }; let cat: Cat = CATS[0]; const p = (this.panel = el('div', 'fac'));
    const has = (c: Cat, id: string) => c.opts.find((o) => o.id === id)!.price === 0 || s.owned.includes(c.id + ':' + id);
    const draw = () => {
      p.innerHTML = ''; const hd = el('div', 'hd', '<h2>Tu fachada</h2>', p), x = el('button', 'alt', 'Listo', hd); x.onclick = () => this.closeFacade(); el('div', '', `Tienes <span class="num" style="font-size:22px;color:#7df0b2">${money(s.cash)}</span>`, p);
      const t = el('div', 'tabs', '', p); for (const c of CATS) { const b = el('button', c === cat ? 'on' : '', c.name, t); b.onclick = () => { cat = c; draw(); }; }
      const o = el('div', 'opts', '', p);
      for (const q of cat.opts) { const b = el('button', draft[cat.id] === q.id ? 'on' : '', `${q.color ? `<i style="background:${q.color}"></i>` : '<span></span>'}<span>${q.name}</span><b>${has(cat, q.id) ? 'Tuyo' : money(q.price)}</b>`, o); b.onclick = () => { draft[cat.id] = q.id; sfx('click'); this.applyFacade(draft); draw(); }; }
      const news = CATS.filter((c) => !has(c, draft[c.id])), cost = news.reduce((a, c) => a + c.opts.find((x) => x.id === draft[c.id])!.price, 0), changed = CATS.some((c) => draft[c.id] !== s.facade[c.id]);
      const buy = el('button', 'go', cost ? `Comprar por ${money(cost)}` : 'Aplicar cambios', p); buy.disabled = !changed || cost > s.cash;
      if (cost > s.cash) el('p', '', `Te faltan ${money(cost - s.cash)}. Puedes probarlo gratis, pero para quedártelo trabaja otro turno.`, p);
      buy.onclick = () => { for (const c of news) s.owned.push(c.id + ':' + draft[c.id]); s.facade = { ...draft }; if (cost) { this.pay(-cost); s.upgraded = true; } sfx('achievement'); this.home.pop = 1; this.party(HOME.x, 4.5, HOME.z + 7); store(s); draw(); };
    };
    draw();
  }
  private closeFacade() { this.applyFacade(this.save.facade); this.panel?.remove(); this.panel = undefined; this.state = 'walk'; this.hud.visible(true); this.unstick(); store(this.save); }
  /** Si la obra dejó algo encima del jugador, lo mueve a la vereda. */
  private unstick() { if (this.home.colliders.some((b) => b.y0 < 1 && circleBox(this.pos.x, this.pos.z, 0.25, b))) this.pos.set(MAILBOX.x + 0.8, 0, MAILBOX.z + 0.6); }
  private party(x: number, y: number, z: number) { const c = this.confetti; c.t = 3; c.m.visible = true; c.p.forEach((p, i) => { p.set(x + Math.random() * 6 - 3, y, z + Math.random() * 2 - 1); c.v[i].set(Math.random() * 7 - 3.5, 3 + Math.random() * 5, Math.random() * 6 - 3); }); }

  // ---------- Trabajo ----------
  private startWork() {
    this.state = 'work'; this.hud.visible(false); if (document.pointerLockElement) document.exitPointerLock();
    const p = this.office.toWorld(DESK.x, DESK.z - 1.22); this.pos.copy(p); this.heading = OFFICE.ry; this.hero.root.position.copy(p); this.hero.root.rotation.y = this.heading; this.hero.mode = 'sit';
    const onTime = this.save.hour < 9.5;
    this.work = new Work(this, (r) => {
      this.work = undefined; const s = this.save, rank = rankOf(s.hits), total = rank.base + r.hits * 12 + r.tips + (onTime ? 20 : 0);
      this.state = 'modal'; const c = this.card(`<h2>${r.hits >= 5 ? '¡Turno redondo!' : r.hits >= 3 ? 'Buen turno' : 'Turno terminado'}</h2><dl><dt>Sueldo de ${rank.name.toLowerCase()}</dt><dd>${money(rank.base)}</dd><dt>${r.hits} de ${r.n} clientes bien asesorados</dt><dd>${money(r.hits * 12)}</dd><dt>Propinas por rapidez</dt><dd>${money(r.tips)}</dd><dt>Puntualidad</dt><dd>${onTime ? '$20' : 'Llegaste tarde'}</dd><dt class="tot">Ganaste</dt><dd class="tot">${money(total)}</dd></dl>`);
      s.hits += r.hits; const now = rankOf(s.hits); if (now !== rank) { el('div', 'tip', `Ascenso: ahora eres <b>${now.name}</b>. Tu sueldo sube a ${money(now.base)} por turno.`, c); sfx('bell'); }
      if (r.lesson) el('div', 'tip', `Para recordar: ${r.lesson}`, c);
      const b = el('button', 'go', 'Cobrar', c); b.focus(); b.onclick = () => {
        b.disabled = true; this.hud.fade('5:30 p. m.', () => {
          this.panel?.remove(); this.panel = undefined; s.worked = true; s.shifts++; s.earned += total; s.hour = 17.5; this.sky.set(17.5); this.state = 'walk'; this.hero.mode = 'idle'; this.hud.visible(true);
          this.pos.copy(this.office.toWorld(DESK.x + 1.5, DESK.z - 1.1)); this.yaw = this.heading = OFFICE.ry + 0.5; this.pitch = 0.15; setTimeout(() => { if (s.shifts === 1) this.hud.toast('Primer sueldo. Úsalo en tu fachada o inviértelo desde la PC de tu casa.', 6); this.pay(total); this.party(this.pos.x, 2, this.pos.z); }, 900); store(s);
        });
      };
    });
  }

  // ---------- Invertir ----------
  private openPC() {
    const s = this.save; this.state = 'pc'; this.keys.clear(); this.hud.visible(false); if (document.pointerLockElement) document.exitPointerLock(); sfx('click');
    this.hero.mode = 'type'; this.hero.root.position.set(PC.x, 0, PC.z); this.hero.root.rotation.y = this.heading = Math.PI; s.market.used = true;
    this.panel = openMarket(s.market, s, () => store(s), () => { this.panel = undefined; this.pos.set(PC.x, 0, PC.z + 0.75); this.yaw = 0.6; this.heading = 0.6; this.hero.mode = 'idle'; this.hud.visible(true); this.state = 'walk'; store(s); });
  }
  /** Coloca en las tiendas lo que se ve hoy. Solo cuando ya puedes comprar empresas. */
  private openShops() { const m = this.save.market, on = canCompanies(m); if (on && !m.clues.length) newClues(m); this.clues.set(on ? m.clues : []); }
  private lookAtShops() {
    const m = this.save.market; if (this.save.worked && this.save.hour > 22.9 || !canCompanies(m)) return;
    for (const k of m.clues) { if (k.seen) continue; const c = coOf(k.id), dx = this.pos.x - c.x, dz = this.pos.z - c.z, f = dx * Math.sin(c.ry) + dz * Math.cos(c.ry), l = dx * Math.cos(c.ry) - dz * Math.sin(c.ry); if (f > 0 && f < 15 && Math.abs(l) < 9) { k.seen = true; sfx('msg'); this.hud.toast(`${c.name}: ${k.good ? 'hay cola en la puerta. Parece que vende mucho.' : 'está cerrado. Algo pasa ahí.'} Decide en tu PC si te sirve.`, 5.5); } }
  }
  private rumor() { const u = canCompanies(this.save.market) ? this.save.market.clues.filter((k) => !k.seen).map((k) => coOf(k.id).name) : []; return u.length ? `Dicen que algo pasa hoy en ${u.join(' y en ')}. Pasa a mirar: está en tu mapa con "!".` : ''; }

  private morning(done: () => void) {
    const s = this.save, had = invested(s.market) > 0.5, r = overnight(s.market, s.day), b = surprise(s.market, s.cash, s.day); if (b) s.cash = b.cash; this.openShops(); store(s);
    if (!had && !b) { done(); return; }
    const sg = (n: number) => (n < 0 ? '-' : '+') + money(Math.abs(n)), cl = (n: number) => (n < 0 ? 'dn' : 'up');
    const c = this.card(`<h2>${r.crash ? 'Cayó toda la bolsa' : had ? (r.total >= 0 ? 'Tu dinero trabajó de noche' : 'Una noche en rojo') : 'Imprevisto'}</h2>`);
    if (had) { const f = (n: string, v: number, p: string) => `<dt>${n}</dt><dd class="${cl(v)}">${p}${sg(v)}</dd>`; el('dl', '', r.rows.map((x) => f(nameOf(x.id), x.delta, `${pct(x.pct)} &nbsp; `)).join('') + (r.interest > 0.4 ? f('Interés de tu ahorro', r.interest, '') : '') + (r.matured ? `<dt>Venció tu plazo fijo, está en tu ahorro</dt><dd>${money(r.matured)}</dd>` : '') + `<dt class="tot">Resultado</dt><dd class="tot ${cl(r.total)}">${sg(r.total)}</dd>`, c); sfx(r.total >= 0 ? 'success' : 'bad'); }
    if (r.crash) el('div', 'tip', 'Las caídas grandes pasan cada cierto tiempo. Si vendes hoy, la pérdida queda fija. Si es dinero que no necesitas pronto, suele convenir esperar.', c);
    if (had) for (const n of r.news) el('div', 'tip', n, c);
    if (b) el('div', 'tip', `<b>${b.bill.text}: ${money(b.bill.cost)}.</b> ${b.bill.how}`, c);
    const go = el('button', 'go', 'Empezar el día', c); go.focus(); go.onclick = () => { this.panel?.remove(); this.panel = undefined; done(); };
  }

  // ---------- Dormir ----------
  private sleep() {
    this.state = 'busy'; this.hero.mode = 'sleep'; this.hero.root.position.set(HOME.x - 4.1, 0.82, HOME.z - 1.95); this.hero.root.rotation.set(-Math.PI / 2, 0, 0); this.pos.set(HOME.x - 4.1, 0, HOME.z - 1.2);
    this.hud.visible(false); const s = this.save;
    setTimeout(() => this.hud.fade(`Día ${s.day + 1}`, () => { s.day++; s.gigs = 0; s.raced = false; s.hour = 8; s.worked = false; s.upgraded = false; this.hero.root.rotation.set(0, 0, 0); this.sky.set(8); this.knock.reset(); this.resetCar(); this.wake(); this.morning(() => { this.state = 'walk'; this.hud.visible(true); store(s); this.hud.toast(this.rumor() || `Día ${s.day}. Llega antes de las 9:30 y ganas $20 extra.`, 6); }); }, 1300), 900);
  }

  // ---------- Metas ----------
  private goal(): { a: string; b: string; x: number; z: number; y?: number; road: boolean } {
    const G = this.gig;
    if (G?.kind === 'reparto') { const l = Math.ceil(G.limit - G.t); return { a: l > 0 ? `Reparto: ${l} s` : 'Reparto: tarde', b: `Lleva el pedido a ${G.to.name}. X para dejarlo`, x: G.to.x, z: G.to.z, road: true }; }
    if (G) { const [x, z] = RACE[G.i]; return { a: `Carrera: ${G.t.toFixed(1)} s`, b: `Aro ${G.i + 1} de ${RACE.length}. Oro en ${MEDALS[0].t} s. X para salir`, x, z, road: true }; }
    const s = this.save, drive = this.state === 'drive', p = drive ? this.car.pos : this.pos, carD = Math.hypot(this.car.pos.x - p.x, this.car.pos.z - p.z);
    const inHome = this.home.inside(p.x, p.z), cheap = Math.min(...CATS.flatMap((c) => c.opts.filter((o) => o.price && !s.owned.includes(c.id + ':' + o.id)).map((o) => o.price)));
    if (!s.worked) {
      const d = Math.hypot(OFFICE_PARK.x - p.x, OFFICE_PARK.z - p.z);
      if (drive) return d < 24 ? { a: 'Estaciona', b: Math.abs(this.car.speed) < 3 && d < 9 ? 'Baja del auto con E' : 'Tu sitio es el verde, junto a la oficina', x: OFFICE_PARK.x, z: OFFICE_PARK.z, road: true } : { a: 'Maneja a la oficina', b: 'Sigue las flechas verdes', x: OFFICE_PARK.x, z: OFFICE_PARK.z, road: true };
      if (this.office.inside(p.x, p.z) || Math.hypot(OFFICE.x - p.x, OFFICE.z - p.z) < 32) { const q = this.office.inside(p.x, p.z) ? this.office.toWorld(DESK.x, DESK.z - 1.5) : this.office.toWorld(0, OFFICE.d / 2); return this.office.inside(p.x, p.z) ? { a: 'Ve a tu escritorio', b: 'Está al fondo, el de la silla libre', x: q.x, z: q.z, road: false } : { a: 'Entra a la oficina', b: 'LM3 Capital, la torre verde', x: q.x, z: q.z, road: false }; }
      if (inHome) return { a: 'Sal de tu casa', b: 'Hoy trabajas en LM3 Capital', x: HOME.x + HOUSE.door.x, z: HOME.z + 5, road: false };
      return { a: 'Sube a tu auto', b: `Está a ${Math.round(carD)} m`, x: this.car.pos.x, z: this.car.pos.z, y: 1.5, road: false };
    }
    const far = Math.hypot(MAILBOX.x - p.x, MAILBOX.z - p.z) > 34, can = s.cash >= cheap && !s.upgraded;
    if (drive) return { a: 'Vuelve a casa', b: can ? `Tienes ${money(s.cash)} para mejorar tu fachada` : !s.gigs ? 'O gana más: repartos, en la R del mapa' : 'Descansa para el siguiente turno', x: HOME_PARK.x, z: HOME_PARK.z + 3, road: true };
    if (far) return { a: 'Vuelve a casa', b: `Tu auto está a ${Math.round(carD)} m`, x: this.car.pos.x, z: this.car.pos.z, y: 1.5, road: false };
    if (can && !inHome) return { a: 'Mejora tu fachada', b: 'Usa el buzón rojo de la entrada', x: MAILBOX.x, z: MAILBOX.z, y: 0.6, road: false };
    if (!s.market.used && s.cash + invested(s.market) >= 20) return { a: 'Invierte lo que ganas', b: 'Usa la PC de tu cuarto', x: PC.x, z: PC.z + 0.5, road: false };
    return { a: 'Duerme', b: 'Mañana hay otro turno', x: HOME.x - 2.7, z: HOME.z - 2.1, road: false };
  }

  // ---------- Simulación ----------
  update(dt: number) {
    this.clock += dt; windTime.value += dt; this.crashT -= dt;
    if (!this.paused && this.playing) { const h = this.save.hour, cap = this.save.worked ? 23 : 16.5; this.save.hour = Math.min(cap, h + dt / 90); this.sky.set(this.save.hour); }
    if (!this.paused) {
      const F = this.state === 'title' ? new THREE.Vector3(HOME.x, 0, HOME.z) : this.state === 'drive' ? this.car.pos : this.pos;
      this.near = this.boxes.filter((b) => b.x0 < F.x + 24 && b.x1 > F.x - 24 && b.z0 < F.z + 24 && b.z1 > F.z - 24);
      if (this.state === 'walk') this.walk(dt); else if (this.state === 'drive') this.drive(dt);
      const c = this.car;
      const obst = [{ x: c.pos.x, z: c.pos.z, r: 1.1 }, { x: c.pos.x + Math.sin(c.h) * 1.4, z: c.pos.z + Math.cos(c.h) * 1.4, r: 0.8 }, { x: c.pos.x - Math.sin(c.h) * 1.4, z: c.pos.z - Math.cos(c.h) * 1.4, r: 0.8 }]; if (this.state === 'walk') obst.push({ x: this.pos.x, z: this.pos.z, r: 0.4 });
      this.traffic.update(dt, this.clock, obst, (t) => { if (Math.hypot(t.x - F.x, t.z - F.z) < 30) sfx('honk'); });
      this.peds.update(dt, { x: c.pos.x, z: c.pos.z, vx: c.vel.x, vz: c.vel.y }, F.x, F.z, () => sfx('yell'));
      this.knock.update(dt, this.near); if (this.state === 'walk' || this.state === 'drive') this.runGig(dt); this.clues.update(dt, F.x, F.z); if (this.state === 'walk' || this.state === 'drive') this.lookAtShops(); this.skids.update(dt, this.state === 'drive' && c.drifting, c.pos.x, c.pos.z, c.h, Math.abs(c.speed)); this.city.signals.set(this.clock);
      if (this.home.update(dt, this.pos.x, this.pos.z) && this.state === 'walk') sfx('door');
      this.office.update(dt, this.pos.x, this.pos.z);
      const seeStaff = Math.hypot(F.x - OFFICE.x, F.z - OFFICE.z) < 55; for (const s of this.staff) { s.root.visible = seeStaff; if (seeStaff) s.update(dt); }
      this.hero.update(dt); this.work?.update(dt);
      const cf = this.confetti; if (cf.t > 0) { cf.t -= dt; const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1); cf.p.forEach((p, i) => { const v = cf.v[i]; v.y -= 7 * dt; v.multiplyScalar(1 - dt * 1.1); p.addScaledVector(v, dt); if (p.y < 0.05) p.y = 0.05; e.set(cf.t * 5 + i, cf.t * 7 + i * 2, 0); cf.m.setMatrixAt(i, m.compose(p, q.setFromEuler(e), one)); }); cf.m.instanceMatrix.needsUpdate = true; if (cf.t <= 0) cf.m.visible = false; }
      this.camera(dt); this.interface(dt);
      this.sky.update(dt, F, this.cam.position); this.glow.set(this.sky.night);
      const inside = this.home.inside(F.x, F.z) ? 1 : this.office.inside(F.x, F.z) ? 2 : 0; this.inLight.position.set(inside === 1 ? HOME.x : this.pos.x, inside === 2 ? 3.6 : 2.0, inside === 1 ? HOME.z : this.pos.z); this.inLight.intensity = damp(this.inLight.intensity, inside === 1 ? 9 : inside === 2 ? 14 : 0, 5, dt);
      const fx = Math.sin(c.h), fz = Math.cos(c.h); this.beam.position.set(c.pos.x + fx * 1.9, 0.75, c.pos.z + fz * 1.9); this.beam.target.position.set(c.pos.x + fx * 14, -0.4, c.pos.z + fz * 14); this.beam.intensity = this.state === 'drive' ? Math.max(0, this.sky.night - 0.3) * 90 : 0;
      seaSound(THREE.MathUtils.clamp((-F.x - 55) / 55, 0, 1));
    }
    this.pressed.clear();
  }

  private walk(dt: number) {
    const f = this.axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']), r = this.axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']), run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const inside = this.home.inside(this.pos.x, this.pos.z), want = f || r ? (run ? (inside ? 4.2 : 6.6) : inside ? 2.6 : 3.4) : 0; this.move = damp(this.move, want, want ? 14 : 18, dt);
    if (want) { const h = Math.atan2(Math.sin(this.yaw) * f - Math.cos(this.yaw) * r, Math.cos(this.yaw) * f + Math.sin(this.yaw) * r); this.heading += angle(h - this.heading) * (1 - Math.exp(-dt * 17)); }
    this.pos.x += Math.sin(this.heading) * this.move * dt; this.pos.z += Math.cos(this.heading) * this.move * dt;
    const push = (n: { nx: number; nz: number; d: number } | null) => { if (n) { this.pos.x += n.nx * n.d; this.pos.z += n.nz * n.d; } };
    for (let k = 0; k < 2; k++) for (const b of this.near) if (b.y1 > this.pos.y + 0.28 && b.y0 < this.pos.y + 1.5) push(circleBox(this.pos.x, this.pos.z, 0.3, b));
    const round = (x: number, z: number, rad: number) => { const dx = this.pos.x - x, dz = this.pos.z - z, d = Math.hypot(dx, dz) || 0.01; if (d < rad) push({ nx: dx / d, nz: dz / d, d: rad - d }); };
    const c = this.car; for (const o of [1.15, 0.4, -0.4, -1.15]) round(c.pos.x + Math.sin(c.h) * o, c.pos.z + Math.cos(c.h) * o, 1.12);
    for (const t of this.traffic.cars) if (Math.hypot(t.x - this.pos.x, t.z - this.pos.z) < 5) for (const o of [1.4, 0, -1.4]) round(t.x + Math.sin(t.h) * o, t.z + Math.cos(t.h) * o, 1.2);
    for (const k of this.knock.solids()) round(k.x, k.z, k.r + 0.25);
    const g = groundY(this.pos.x, this.pos.z);
    if (this.pressed.has('Space') && !this.airborne) { this.vy = 4.4; this.airborne = true; sfx('jump'); }
    if (this.airborne) { this.vy -= 12.5 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= g && this.vy < 0) { this.pos.y = g; this.airborne = false; sfx('step'); } } else this.pos.y = damp(this.pos.y, g, 16, dt);
    this.hero.mode = this.move > 4 ? 'run' : this.move > 0.35 ? 'walk' : 'idle'; this.hero.speed = this.move;
    this.hero.root.position.copy(this.pos); this.hero.root.rotation.y = this.heading;
    // La cámara se acomoda sola detrás del personaje si no usas el mouse
    this.mouseT += dt; if (this.mouseT > 1.1 && this.move > 0.5 && f >= 0) this.yaw += angle(this.heading - this.yaw) * (1 - Math.exp(-dt * (r && !f ? 0.55 : 1.9)));
  }

  private drive(dt: number) {
    const c = this.car, gas = this.axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']), steer = this.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    // Ayuda al volante: si sueltas A y D, el auto se alinea con la calle
    if (this.save.assist && !steer && c.speed > 4 && onRoad(c.pos.x, c.pos.z)) { const q = Math.round(c.h / (Math.PI / 2)) * (Math.PI / 2) - c.h; if (Math.abs(q) < 0.3) c.h += q * (1 - Math.exp(-dt * 2.6)); }
    c.update(dt, { gas, steer, brake: this.keys.has('Space') }, this.near, groundY);
    let hit = c.impact; const fx = Math.sin(c.h), fz = Math.cos(c.h);
    for (const t of this.traffic.cars) if (Math.hypot(t.x - c.pos.x, t.z - c.pos.z) < 6) for (const a of [1.2, 0, -1.2]) for (const b of [1.4, 0, -1.4]) { const dx = c.pos.x + fx * a - t.x - Math.sin(t.h) * b, dz = c.pos.z + fz * a - t.z - Math.cos(t.h) * b, d = Math.hypot(dx, dz) || 0.01; if (d < 1.76) { c.bounce(dx / d, dz / d, 1.76 - d, a); hit = Math.max(hit, c.impact); t.v = 0; t.honk = Math.max(t.honk, 1.4); } }
    if (hit > 2.2 && this.crashT < 0) { sfx('crash'); if (this.gig?.kind === 'reparto') this.gig.hits++; this.shake = Math.min(0.45, hit * 0.035); this.crashT = 0.5; }
    if (this.knock.hit(c.pos.x, c.pos.z, c.h, c.vel.x, c.vel.y)) sfx('thud');
    this.pos.copy(c.pos); engineSound(true, c.speed, Math.abs(gas)); this.hud.setSpeed(Math.abs(c.speed) * 3.6);
    this.mouseT += dt; if (this.mouseT > 0.7) { const back = c.speed < -1.5 ? Math.PI : 0; if (!back || this.mouseT > 1.6) this.yaw += angle(c.h + back - this.yaw) * (1 - Math.exp(-dt * 4.6)); this.pitch = damp(this.pitch, 0.2, 2, dt); }
  }

  private camera(dt: number) {
    const cam = this.cam, st = this.state; let fov = 58;
    if (st === 'title') { const a = 0.35 + Math.sin(this.clock * 0.09) * 0.42; cam.position.set(HOME.x + 5 + Math.sin(a) * 17, 4.4 + Math.sin(this.clock * 0.13) * 0.8, HOME.z + 4 + Math.cos(a) * 17); this.look.set(HOME.x - 1.5, 2.1, HOME.z + 3); cam.lookAt(this.look); this.hero.root.position.set(HOME.x + 5.4, 0, HOME.z + 11.2); this.hero.root.rotation.y = a; this.hero.mode = 'idle'; }
    else if (st === 'facade') { const a = 0.22 + Math.sin(this.clock * 0.25) * 0.3, t = new THREE.Vector3(HOME.x + 1.6 + Math.sin(a) * 19, 5.6, HOME.z + 3 + Math.cos(a) * 19); cam.position.lerp(t, 1 - Math.exp(-dt * 3)); this.look.lerp(new THREE.Vector3(HOME.x + 3.4, 2.4, HOME.z + 3), 1 - Math.exp(-dt * 3)); cam.lookAt(this.look); }
    else if (st === 'work' || (st === 'modal')) { const t = this.office.toWorld(DESK.x + 1.15, DESK.z - 2.75, 1.95); cam.position.lerp(t, 1 - Math.exp(-dt * 4)); this.look.lerp(this.office.toWorld(DESK.x - 0.35, DESK.z + 1.2, 1.12), 1 - Math.exp(-dt * 4)); cam.lookAt(this.look); fov = 50; }
    else if (st === 'shop') { const a = 0.95 + Math.sin(this.clock * 0.35) * 0.55; cam.position.lerp(new THREE.Vector3(DEALER.x + Math.sin(a) * 7.2, 2.3, DEALER.z + 0.6 + Math.cos(a) * 7.2), 1 - Math.exp(-dt * 3.5)); this.look.lerp(new THREE.Vector3(DEALER.x + 1.0, 0.75, DEALER.z - 1.5), 1 - Math.exp(-dt * 3.5)); cam.lookAt(this.look); }
    else if (st === 'pc') { cam.position.lerp(new THREE.Vector3(PC.x + 0.75, 1.65, PC.z + 1.1), 1 - Math.exp(-dt * 4)); this.look.lerp(new THREE.Vector3(PC.x - 0.1, 1.2, HOME.z - 3.6), 1 - Math.exp(-dt * 4)); cam.lookAt(this.look); }
    else if (st === 'busy') { cam.position.lerp(new THREE.Vector3(HOME.x - 1.2, 2.2, HOME.z + 0.4), 1 - Math.exp(-dt * 3)); this.look.lerp(new THREE.Vector3(HOME.x - 4, 0.6, HOME.z - 2.6), 1 - Math.exp(-dt * 3)); cam.lookAt(this.look); }
    else {
      const drive = st === 'drive', inside = !drive && (this.home.inside(this.pos.x, this.pos.z) || this.office.inside(this.pos.x, this.pos.z)), sp = drive ? Math.abs(this.car.speed) : 0;
      const T = new THREE.Vector3(this.pos.x, this.pos.y + (drive ? 1.35 : 1.5), this.pos.z), cp = Math.cos(this.pitch), d = new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
      const want = drive ? 6.4 + sp * 0.07 : inside ? 2.7 : 4.2; let free = want; for (const b of this.near) if (b.cam) free = Math.min(free, ray(T, d, b, want)); if (T.y + d.y * free < 0.25) free = Math.min(free, (T.y - 0.25) / -d.y);
      const lim = Math.max(0.55, free - 0.18); this.dist = lim < this.dist ? damp(this.dist, lim, 26, dt) : damp(this.dist, lim, 4, dt);
      this.camPos.copy(T).addScaledVector(d, this.dist); this.shake = damp(this.shake, 0, 6, dt); if (this.shake > 0.01) this.camPos.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.shake));
      cam.position.copy(this.camPos); this.look.copy(T).addScaledVector(d, -2); if (!drive) this.look.y += 0.05; cam.lookAt(this.look); fov = drive ? 58 + sp * 0.75 : inside ? 66 : 58; this.hero.root.visible = !drive && this.dist > 0.8;
    }
    this.fov = damp(this.fov, fov, 4, dt); if (Math.abs(cam.fov - this.fov) > 0.05) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }

  private interface(dt: number) {
    const on = this.state === 'walk' || this.state === 'drive'; this.marker.visible = this.arrows.visible = on; if (!on) return;
    const g = this.goal(), s = this.save, p = this.pos, drive = this.state === 'drive', wd = (x: number, z: number) => Math.hypot(p.x - x, p.z - z);
    this.hud.setGoal(g.a, g.b); this.hud.setMoney(s.cash, invested(s.market), s.day, s.hour, dt); this.hud.setHelp(drive);
    const y = groundY(g.x, g.z); this.marker.position.set(g.x, y, g.z); this.marker.children[0].position.y = 2.1 + (g.y ?? 0) + Math.sin(this.clock * 3.2) * 0.14; this.marker.children[0].rotation.y = this.clock * 2; const rs = this.gig ? 6 : g.road ? 2.6 : 1; this.marker.children[1].scale.setScalar(rs * (1 + Math.sin(this.clock * 3.2) * 0.06)); this.marker.visible = !(g.y === 1.5) || !drive;
    // Acción disponible
    let text: string | null = null; this.action = null; const q = this.office.toWorld(DESK.x, DESK.z - 1.4), can = (t: string, a: () => void) => { text = t; this.action = a; };
    const pk = PICKUPS.find((q) => wd(q.x, q.z) < 6), free = !this.gig && this.gigCool < 0, slow = !drive || Math.abs(this.car.speed) < 6, f = drive ? ' (F para bajar)' : '';
    if (pk && free && slow) { if (s.gigs < DELIVERIES) can(`Reparto de ${pk.name}, ${s.gigs + 1} de ${DELIVERIES}${f}`, () => this.startDelivery(pk)); else text = 'Mañana hay más repartos'; }
    else if (drive && free && slow && wd(RACE_START.x, RACE_START.z) < 6) can(`Correr la vuelta al malecón${s.best ? `. Récord ${s.best.toFixed(1)} s` : ''}${f}`, () => this.startRace());
    else if (drive) { if (Math.abs(this.car.speed) < 2.5) can('Bajar del auto', () => this.exitCar()); }
    else if (wd(DEALER.x, DEALER.z) < 4 && wd(DEALER.x, DEALER.z) < wd(this.car.pos.x, this.car.pos.z)) can('Ver autos y mejoras', () => this.openShop());
    else if (!s.worked && wd(q.x, q.z) < 2) can('Empezar a trabajar', () => this.startWork());
    else if (wd(MAILBOX.x, MAILBOX.z) < 1.9) can('Cambiar la fachada', () => this.openFacade());
    else if (this.home.inside(p.x, p.z) && wd(PC.x, PC.z) < 1.3) can('Invertir en la PC', () => this.openPC());
    else if (s.worked && this.home.inside(p.x, p.z) && wd(HOME.x - 3.2, HOME.z - 2.4) < 2.3) can('Dormir', () => this.sleep());
    else if (wd(this.car.pos.x, this.car.pos.z) < 3.4) can('Subir al auto', () => this.enterCar());
    this.hud.setPrompt(text);
    // GPS
    this.pathT -= dt; const guide = g.road || (!drive && g.y === 1.5 && wd(g.x, g.z) > 60); if (this.pathT < 0) { this.pathT = 0.25; this.path = guide ? this.pathTo(p.x, p.z, g.x, g.z) : []; }
    let n = 0; const m = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    if (drive && g.road) { let off = 5 + ((this.clock * 5) % 7); for (let i = 1; i < this.path.length && n < 26; i++) { const [ax, az] = this.path[i - 1], [bx, bz] = this.path[i], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; while (off < L && n < 26) { const x = ax + dx * off - (i < this.path.length - 1 ? dz * 3 : 0), z = az + dz * off + (i < this.path.length - 1 ? dx * 3 : 0); this.arrows.setMatrixAt(n++, m.compose(new THREE.Vector3(x, groundY(x, z) + 0.05, z), Q.setFromAxisAngle(U, Math.atan2(dx, dz)), one)); off += 7; } off -= L; } }
    this.arrows.count = n; this.arrows.instanceMatrix.needsUpdate = true;
    this.mapT -= dt; if (this.mapT < 0) { this.mapT = 0.05; const marks = this.traffic.cars.map((c) => ({ x: c.x, z: c.z, c: '#ffffff' })), spots = [...PICKUPS.map((q) => [q.x, q.z, 'R']), [RACE_START.x, RACE_START.z, '1'], [DEALER.x, DEALER.z, 'A']] as [number, number, string][]; if (!drive) marks.push({ x: this.car.pos.x, z: this.car.pos.z, c: '#ff6b5e' }); this.hud.drawMap(p.x, p.z, this.yaw, drive ? this.car.h : this.heading, this.path, marks, [HOME.x, HOME.z], [OFFICE.x, OFFICE.z], canCompanies(s.market) ? s.market.clues.filter((k) => !k.seen).map((k) => { const c = coOf(k.id); return [c.x, c.z] as [number, number]; }) : [], spots); }
  }

  /** Ruta por la pista y, al final, la entrada correcta al estacionamiento. */
  private pathTo(x: number, z: number, gx: number, gz: number): [number, number][] {
    if (Math.hypot(gx - x, gz - z) < 13.5 && !onRoad(x, z)) return [[x, z], [gx, gz]];
    if (gx !== OFFICE_PARK.x) return [...route(x, z, gx, gz), [gx, gz]];
    return x > 36 && Math.abs(z - gz) < 5 ? [[x, z], [gx, gz]] : [...route(x, z, 32, gz), [gx, gz]];
  }

  render() { this.renderer.render(this.scene, this.cam); }

  /** Baja o sube la resolución según lo que aguante la computadora. */
  measure(ms: number) {
    if (this.save.quality !== 'auto' || ms > 400) return; this.frames.push(ms); if (this.frames.length < 50) return;
    const a = [...this.frames].sort((x, y) => x - y)[25]; this.frames = [];
    const next = a > 24 ? Math.max(0.5, this.res * 0.84) : a < 14 && this.res < 1 ? Math.min(1, this.res * 1.08) : this.res;
    if (Math.abs(next - this.res) > 0.01) { this.res = next; this.resize(); }
    if (a > 30 && this.res <= 0.5 && this.sky.sun.shadow.mapSize.x > 1024) { const sh = this.sky.sun.shadow; sh.mapSize.set(1024, 1024); sh.map?.dispose(); sh.map = null; }
  }
  /** Punto del mundo a píxeles de pantalla. */
  project(v: THREE.Vector3) { const q = v.clone().project(this.cam); return [(q.x * 0.5 + 0.5) * innerWidth, (-q.y * 0.5 + 0.5) * innerHeight]; }
  get officeRef() { return this.office; }
}

/** Distancia del rayo a la caja, o max si no la toca. */
function ray(o: THREE.Vector3, d: THREE.Vector3, b: Box, max: number) {
  let t0 = 0, t1 = max;
  for (const [p, v, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) { if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) return max; continue; } let a = (lo - p) / v, c = (hi - p) / v; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return max; }
  return t0 > 0 ? t0 : max;
}

/** Un turno: seis clientes se sientan al frente y eliges qué les conviene. */
class Work {
  private n = 6; private i = -1; private hits = 0; private tips = 0; private lesson = ''; private list: Client[]; private guest?: Character; private t = 0; private phase: 'in' | 'ask' | 'show' | 'end' = 'in'; private limit = 20;
  private ui = el('div', 'work', '<div class="why" hidden></div><div class="bar"><i></i></div><div class="ans"></div>'); private bubble = el('div', 'say'); private score = el('div', 'score'); private btn: HTMLButtonElement[];
  constructor(private g: Game, private done: (r: { hits: number; n: number; tips: number; lesson: string }) => void) {
    // Al menos uno de cada respuesta, el resto al azar
    const mix = (a: Client[]) => a.map((c) => [Math.random(), c] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]), seen = new Set<Client>(), by = [0, 1, 2, 3].map((k) => mix(CLIENTS.filter((c) => c.a === k))); by.forEach((l) => seen.add(l[0]));
    this.list = mix([...seen, ...mix(CLIENTS.filter((c) => !seen.has(c))).slice(0, 2)]);
    this.btn = ANSWERS.map((a, k) => { const b = el('button', '', `<b><kbd>${k + 1}</kbd>${a.name}</b><small>${a.hint}</small>`, this.ui.querySelector<HTMLElement>('.ans')!); b.onclick = () => this.answer(k); return b; });
    this.next();
  }
  get current() { return this.list[this.i]; }
  private next() {
    this.guest?.dispose(); this.i++; if (this.i >= this.n) { this.phase = 'end'; this.ui.remove(); this.bubble.remove(); this.score.remove(); this.done({ hits: this.hits, n: this.n, tips: this.tips, lesson: this.lesson }); return; }
    this.guest = new Character(randomLook(Math.random)); this.g.scene.add(this.guest.root); this.phase = 'in'; this.t = 0; this.bubble.hidden = true; this.btn.forEach((b) => { b.className = ''; b.disabled = true; }); this.ui.querySelector<HTMLElement>('.why')!.hidden = true;
    this.score.textContent = `Cliente ${this.i + 1} de ${this.n}. Aciertos: ${this.hits}`;
  }
  answer(k: number) {
    if (this.phase !== 'ask') return; const c = this.current, good = k === c.a; this.phase = 'show'; const left = 1 - this.t / this.limit; this.t = 0;
    if (good) { this.hits++; this.tips += Math.round(Math.max(0, left) * 8); sfx('good'); this.guest!.mode = 'talk'; } else { sfx('bad'); this.guest!.mode = 'sad'; this.lesson = c.why; }
    this.btn.forEach((b, j) => { b.disabled = true; if (j === c.a) b.className = 'good'; else if (j === k) b.className = 'bad'; });
    const w = this.ui.querySelector<HTMLElement>('.why')!; w.hidden = false; w.textContent = (good ? '¡Bien! ' : k < 0 ? 'Se cansó de esperar. ' : 'No le convenía. ') + c.why; this.bubble.hidden = true;
  }
  update(dt: number) {
    if (this.phase === 'end') return; this.t += dt; const G = this.guest!, o = this.g.officeRef;
    if (this.phase === 'in') {
      const k = Math.min(1, this.t / 1.1), p = o.toWorld(DESK.x + (1 - k) * 1.9, DESK.z + 1.18 + Math.sin(k * Math.PI) * 0.35); G.root.position.copy(p); G.mode = k < 0.9 ? 'walk' : 'sit'; G.speed = 1.8; G.root.rotation.y = OFFICE.ry + (k < 0.85 ? -Math.PI / 2 : Math.PI);
      if (this.t > 1.35) { this.phase = 'ask'; this.t = 0; G.mode = 'talk'; this.bubble.textContent = this.current.say; this.bubble.hidden = false; this.btn.forEach((b) => (b.disabled = false)); sfx('msg'); }
    } else if (this.phase === 'ask') { if (this.t > this.limit) this.answer(-1); }
    else if (this.t > (this.btn.some((b) => b.className === 'bad') ? 4.6 : 3.2)) { this.next(); return; }
    this.ui.querySelector<HTMLElement>('.bar i')!.style.width = (this.phase === 'ask' ? Math.max(0, 1 - this.t / this.limit) * 100 : this.phase === 'in' ? 100 : 0) + '%';
    G.update(dt); const [x, y] = this.g.project(G.root.position.clone().add(new THREE.Vector3(0, 1.55, 0))); this.bubble.style.left = Math.max(200, Math.min(innerWidth - 200, x)) + 'px'; this.bubble.style.top = Math.max(120, y) + 'px';
  }
}
