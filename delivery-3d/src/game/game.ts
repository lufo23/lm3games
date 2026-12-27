// Une todo: ciudad, moto, pedidos, trampas, policía, clientes y el día a día.
import * as THREE from 'three';
import { NIVELES, nivelDe, nivelMoto, puntos, zonaDe } from './nivel';
import { Cel, type App } from '../ui/cel';
import { avanza, PLENO, retosDe, type Hecho, type Reto } from './retos';
import { rng, type Box } from '../world/builder';
import { windTime } from '../world/materials';
import { buildCity, KIOSK, PIQUES, lampGlow, type City } from '../world/city';
import { BUMPS, district, groundY, hasSignal, HOLES, inCerro, laneAt, onPuente, onRoad, OVALO, pathLen, placeName, RAMPS, route, RX, RZ, signalFor } from '../world/grid';
import { COSTA, costaH, costaP, enCosta } from '../world/costa';
import { buildCosta } from '../world/costaVerde';
import { Sky } from '../world/sky';
import { Fx, Ground } from './fx';
import { Post, type Tier } from './post';
import { Moto, WHEELIE } from '../actors/moto';
import { Character, HAIRS, randomLook } from '../actors/character';
import { Knock, Peds, Skids, Traffic } from '../actors/life';
import { officer, Police } from '../actors/police';
import { el, Hud, TOUCH } from '../ui/hud';
import { Pads } from '../ui/touch';
import { engineSound, setMusicMode, setVolumes, sfx, sirenSound, unlock, voice } from '../ui/audio';
import { APP, AREPA, BAGS, CLIENTS, COMBI, COMEBACKS, COPS, CROWD, DROPS, EXCUSES, BITE, AREPA_TURBO, FINE, HERO_NAME, HUNGRY, LIVES, LOST, MOTOS, pick, RED_BONUS, RESTS, SHOUTS, soles, STAR_AT, SUSPICION, TICKET, WITNESS, type Client, type Drop, type Food, type Rest } from './data';
import { LIST, rank, Tricks } from './tricks';
import { GRUPOS, PICAS, Pique, RETOS, type Grupo } from './piques';
import { fresh, load, store, type Save } from './state';

type State = 'title' | 'ride' | 'talk' | 'card';
interface Order { rest: Rest; food: Food; drop: Drop; client: Client; pay: number; /** Segundos para entregar y para recoger. */ limit: number; wait: number; t: number; m: number; got: boolean; state: number; bites: number; seen: number; reds: number; moved: boolean; trick: boolean }
interface Option { label: string; sub?: string; cls?: string; off?: boolean; go: () => void }
const START = { x: 35, z: -14, h: Math.PI };
const SHIFT = { from: 12, to: 21, sec: 480 };
/** Hasta dónde se ve: más allá todo lo tapa la neblina limeña. */
const VIEW = TOUCH ? 162 : 260, TRAFFIC = TOUCH ? 125 : 140;
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Estrellas que le quedan al pedido según el tiempo usado (0 a 1). */
const starsAt = (k: number) => 5 - STAR_AT.filter((a) => k >= a).length;

interface Place { id: string; name: string; x: number; z: number; /** A cuántos metros cuenta como llegar. */ r: number; say: string }
const PLACES: Place[] = [
  { id: 'kennedy', name: 'Parque Kennedy', x: -7.4, z: 24, r: 7, say: 'Parque Kennedy. Métete al parque a saludar a los gatos: el óvalo está al otro lado.' },
  { id: 'gamarra', name: 'Gamarra', x: 128, z: -37, r: 7, say: 'Gamarra. Entra de frente por el jirón, que la moto pasa.' },
  { id: 'puente', name: 'Puente de los Suspiros', x: -64, z: -104, r: 7, say: 'Puente de los Suspiros. Crúzalo de frente, o entra por el costado y pasa por debajo.' },
  { id: 'cerro', name: 'Cerro San Cristóbal', x: 257.3, z: 132.6, r: 6, say: 'Llegaste a la cruz del cerro. Toma vuelo, salta la baranda y baja volando por los techos.' },
  { id: 'matute', name: 'Matute', x: 128, z: 160, r: 9, say: 'Estadio Alejandro Villanueva, Matute para los amigos. Hoy no hay partido, pero igual hay cola.' },
  { id: 'piques', name: 'Piques', x: PIQUES.x, z: PIQUES.z, r: 6, say: 'Aquí se juntan los motorizados. Toca el botón para bajar a la Costa Verde.' },
];

export class Game {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, 0.12, 1100); renderer: THREE.WebGLRenderer;
  save: Save; state: State = 'title'; hud = new Hud(); moto = new Moto(); hour = SHIFT.from; order?: Order; offers: Order[] = [];
  patience = 100; /** Manejo libre: sin pedidos, reloj ni policía. */ free = false; /** Lugar al que lleva el GPS en manejo libre. */ private dest?: Place; private freeHour = 15; private freeDir = 1; private visited = new Set<string>();
  private city: City; private sky: Sky; private glow: ReturnType<typeof lampGlow>;
  private traffic = new Traffic(TOUCH ? 28 : 40); private peds = new Peds(TOUCH ? 13 : 20); police = new Police(8); private skids = new Skids(); private knock: Knock;
  private marker = new THREE.Group(); private arrows: THREE.InstancedMesh; private fx = new Fx(); private floor = new Ground(); private post: Post; private headlight?: THREE.SpotLight; private puffT = 0; private fell = 0; private wasBoost = 0;
  /** Pique en curso en la Costa Verde. */ race?: Pique; private costa?: THREE.Group; private gasT = 0; private beep = 9;
  private boxes: Box[]; private near: Box[] = []; private keys = new Set<string>(); private pads?: Pads;
  private yaw = Math.PI; private dist = 5; private look = new THREE.Vector3(); private shake = 0; private peek = 0; private fov = 60; private clock = 0;
  path: [number, number][] = []; private pathT = 0; private mapT = 0;
  paused = false; private panel?: HTMLElement; private talkEl?: HTMLElement; private offerEl?: HTMLElement; private offerT = 0; private ops: Option[] = []; private action: (() => void) | null = null;
  private person?: Character; private leaving?: { c: Character; t: number; h: number }; private camAt?: THREE.Vector3; private camLook?: THREE.Vector3; private autoT = 0;
  private crossing = ''; private hurtT = 0; private eatT = 0; private shoutT = 0; private hungryT = 12; private combiT = 6; private bumpId = -1; private bumpT = 0; private safeT = 0; tricks = new Tricks(); private lost = 0; private lastStars = 5; private tickT = 0; private place = ''; private placeT = 0; private hopped = false; private pressT = 0; private driftT = 0; private snake = 0; private sinceLand = 9; private auto = false;
  day = { gross: 0, reds: 0, bites: 0, bribes: 0, orders: 0, refunds: 0, tricks: 0 }; retos: Reto[] = []; private moved = new Set<string>(); private places0 = new Set<string>(); private streak = 0; private titleEl?: HTMLElement; private cel?: Cel;
  private res = 1; private frames: number[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !TOUCH, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.post = new Post(this.renderer, this.scene, this.cam);
    this.scene.fog = new THREE.Fog('#cfeaf7', VIEW * 0.3, VIEW * 0.98); const saved = load(); this.save = saved ?? fresh();
    this.sky = new Sky(this.scene, this.renderer); this.city = buildCity(this.scene); this.boxes = this.city.colliders; this.knock = new Knock(this.city.bins); this.glow = lampGlow(this.city.lamps);
    const gem = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 4), new THREE.MeshBasicMaterial({ color: '#d6ff3f', toneMapped: false })); gem.rotation.x = Math.PI;
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.3, 3.75, 40), new THREE.MeshBasicMaterial({ color: '#d6ff3f', transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 7, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#d6ff3f', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); beam.position.y = 3.5; this.marker.add(gem, ring, beam);
    const ar = new THREE.Shape(); ar.moveTo(0, 0.8); ar.lineTo(0.7, -0.1); ar.lineTo(0.7, -0.65); ar.lineTo(0, 0.2); ar.lineTo(-0.7, -0.65); ar.lineTo(-0.7, -0.1); const ag = new THREE.ShapeGeometry(ar); ag.rotateX(Math.PI / 2);
    this.arrows = new THREE.InstancedMesh(ag, new THREE.MeshBasicMaterial({ color: '#d6ff3f', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), 24); this.arrows.frustumCulled = false;
    this.skids.onSmoke = (x, y, z) => { this.fx.smoke(x, y, z, { size: 0.75, al: 0.4, life: 1.1 }); };
    if (!TOUCH) { const h = new THREE.SpotLight('#ffe9c4', 0, 50, 0.42, 0.8, 0.9); h.position.set(0, 1.05, 0.7); h.target.position.set(0, -1.4, 14); this.moto.root.add(h, h.target); this.headlight = h; }
    this.scene.add(this.traffic.group, this.peds.group, this.police.group, this.skids.group, this.knock.group, this.glow.group, this.moto.root, this.marker, this.arrows, this.fx.group, this.floor.group);
    this.hud.bakeMap(this.boxes, BUMPS, RAMPS); this.hud.onPrompt = () => this.action?.();
    if (TOUCH) { document.body.classList.add('touch'); this.pads = new Pads({ eat: () => this.playing && this.eat(), shout: () => this.playing && this.shout(), pause: () => this.pause(true) }); this.pads.show(false); }
    addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); this.keys.add(e.code); if (!e.repeat) this.onKey(e.code); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); if (this.playing && !location.hash.startsWith('#test')) this.pause(true); });
    addEventListener('resize', () => this.resize()); this.renderer.shadowMap.autoUpdate = !TOUCH;
    this.fit(); this.applyPrefs(); this.sky.set(17.2); this.moto.place(START.x, START.z, START.h, -0.12); this.traffic.scatter(START.x, START.z); this.tricks.onTrick = (n) => { this.moved.add(n); this.reto('pirueta'); this.reto('variadas', this.moved.size, true); if (n === '¡Pegadito!') this.reto('pegadito'); if (n === 'Mortal' || n === 'Vuelta completa') this.reto('aire'); if (!this.save.moves.includes(n) && LIST.some((q) => q.id === n)) { this.save.moves.push(n); sfx('good'); } }; this.title(!!saved);
  }
  get playing() { return this.state === 'ride' && !this.paused; }

  onKey(k: string) {
    // En menús, las flechas pasan de botón en botón
    const box = this.panel ?? this.cel?.root ?? (this.state === 'title' ? this.titleEl : undefined); if (box && /^Arrow/.test(k) && !(document.activeElement instanceof HTMLInputElement)) { const l = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), input')], i = l.indexOf(document.activeElement as HTMLElement); l[(i + (k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1) + l.length) % l.length]?.focus(); return; }
    if (this.cel && (k === 'Escape' || k === 'KeyP')) { this.cel.back?.(); return; }
    if (this.state === 'talk') { const m = /^(?:Digit|Numpad)([1-5])$/.exec(k); if (m) this.choose(+m[1] - 1); return; }
    if (k === 'Escape' || k === 'KeyP') { if (this.state === 'ride') this.pause(!this.paused); return; }
    if (!this.playing) return;
    if (k === 'KeyE' || k === 'Enter') this.action?.(); if (k === 'KeyC') this.eat(); if (k === 'KeyH') this.shout(); if (k === 'KeyR') this.rescue();
    if (this.offerEl && /^Digit[1-8]$/.test(k)) (this.offerEl.querySelectorAll('button')[+k.slice(-1) - 1] as HTMLButtonElement | undefined)?.click();
  }
  private axis(a: string[], b: string[]) { return (a.some((k) => this.keys.has(k)) ? 1 : 0) - (b.some((k) => this.keys.has(k)) ? 1 : 0); }

  // ---------- Pantallas ----------
  private card(html: string, wide = false) { this.panel?.remove(); this.panel = el('div', 'card' + (wide ? ' wide' : ''), html); return this.panel; }
  private close() { this.panel?.remove(); this.panel = undefined; }

  private title(has: boolean) {
    this.state = 'title'; this.close(); this.shutCel(); this.titleEl?.remove(); this.hud.visible(false); this.pads?.show(false); setMusicMode('title'); this.sky.set(18.35); const s = this.save, p = (this.titleEl = el('div', 'title')), b = el('div', '', '<h1>Al Toque<em>Delivery</em></h1>', p);
    const full = () => { if (TOUCH) document.documentElement.requestFullscreen?.().then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {}); };
    const w = el('button', 'go', has ? 'Seguir' : 'Jugar', b); w.onclick = () => { unlock(); full(); sfx('success'); p.remove(); this.titleEl = undefined; this.fit(); if (has) this.phone(); else this.intro(); }; w.focus({ preventScroll: true });
    el('p', '', has ? `Día ${s.day}. Nivel "${NIVELES[nivelDe(s)].name}", con ${soles(s.cash)} en el bolsillo.` : 'Una moto vieja, una Lima enorme y tres pedidos tarde.', b);
  }

  // ---------- Celular: el único menú ----------
  private shutCel() { this.cel?.remove(); this.cel = undefined; }
  /** Inicio del celular. En la calle, el juego queda en pausa mientras está abierto. */
  phone() {
    this.shutCel(); const s = this.save, out = this.state === 'title', close = out ? () => this.title(!!load()) : () => this.pause(false), c = (this.cel = new Cel(`Día ${s.day}   ★ ${s.stars.toFixed(1)}   ${soles(s.cash)}`, close)), o = this.order, home = () => this.phone(); if (out) c.root.querySelector('.cerrar')!.textContent = 'Salir';
    const start = (free: boolean) => { sfx('click'); if (out) { this.begin(free); return; } if (this.race) { this.paused = false; this.shutCel(); this.stopShift(); this.free = free; this.backToLima(); return; } this.pause(false); if (this.free !== free) this.setFree(free); else if (!free && !o) this.offer(); };
    const apps: App[] = [
      { id: 'retos', name: 'Retos', color: '#d98a00', badge: this.retos.length ? `${this.retos.filter((q) => q.done >= q.n).length}/3` : undefined, go: () => this.appRetos(home) }, { id: 'zonas', name: 'Zonas', color: '#1f8a4c', badge: `${Math.min(4, nivelDe(s) + 1)}/4`, go: () => this.appZonas(home) },
      { id: 'moto', name: 'Taller', color: '#c4005a', go: () => this.appTaller(home) }, { id: 'piques', name: 'Piques', color: '#23202b', go: () => this.appPiques(home) },
      { id: 'trucos', name: 'Piruetas', color: '#5b1fd0', badge: `${s.moves.length}/${LIST.length}`, go: () => this.appTrucos(home) }, { id: 'ayuda', name: 'Ayuda', color: '#1d6fd8', go: () => this.appAyuda(home) }, { id: 'ajustes', name: 'Ajustes', color: '#5a6472', go: () => this.appAjustes(home) },
      ...(out ? [] : [{ id: 'salir' as const, name: 'Salir', color: '#7a1746', go: () => this.quit() }]),
    ];
    const paid = this.race?.bet ? 'Pierdes la apuesta' : '';
    c.home({ title: out || this.free || this.race ? 'Trabajar' : o ? 'Seguir con el pedido' : 'Buscar pedido', sub: paid || (o && !this.free ? `${o.got ? o.drop.name : o.rest.name}` : `Turno del día ${s.day}`), go: () => start(false) }, { title: this.free && !out && !this.race ? 'Seguir paseando' : 'Manejar libre', sub: paid || (o ? 'Dejas el pedido, sin castigo' : 'Sin pedidos, reloj ni policía'), go: () => start(true) }, apps);
  }
  private quit() { this.shutCel(); this.paused = false; this.offerEl?.remove(); this.offerEl = undefined; this.clearPerson(); this.police.end(); this.order = undefined; this.hud.hush(); if (this.race) this.leaveCosta(); store(this.save); this.moto.place(START.x, START.z, START.h, -0.12); this.title(true); }
  private appRetos(back: () => void) { const L = this.retos.length ? this.retos : retosDe(this.save.day); this.cel!.app(`Retos del día ${this.save.day}`, `<ul class="retos">${L.map((q) => `<li class="${q.done >= q.n ? 'ok' : ''}"><span>${q.text}</span><b>${q.done >= q.n ? '¡Listo!' : soles(q.pay)}</b>${q.n > 1 && q.done < q.n ? `<div class="bar"><i style="width:${(q.done / q.n) * 100}%"></i></div>` : ''}</li>`).join('')}</ul><p>Si cumples los tres en el mismo turno, ${soles(PLENO)} más. Cuentan solo cuando trabajas.</p>`, back); }
  private appZonas(back: () => void) {
    const s = this.save, n = nivelDe(s), p = puntos(s), next = NIVELES[n + 1], out = this.state === 'title'; const c = this.cel!.app('Zonas', `<div class="nivel"><b>${NIVELES[n].name}</b><span>${next ? `${p} de ${next.pts} puntos` : `${p} puntos`}</span>${next ? `<div class="bar"><i style="width:${((p - NIVELES[n].pts) / (next.pts - NIVELES[n].pts)) * 100}%"></i></div>` : ''}<small>Cada entrega da 1 punto y cada reto cumplido da 2.</small></div><ul class="retos">${NIVELES.filter((q) => q.zona).map((q, i) => `<li class="${i <= n ? 'ok' : 'no'}"><span>${q.zona}</span><b>${i <= n ? (q.extra ? `Paga ${Math.round(q.extra * 100)}% más` : 'Abierta') : `${q.pts} puntos`}</b></li>`).join('')}</ul><h3>Pasear: elige y te guía el GPS</h3><div class="grid"></div>`, back), g = c.querySelector<HTMLElement>('.grid')!;
    for (const q of PLACES) { const b = el('button', 'alt', `<b>${q.name}</b>${this.visited.has(q.id) ? '<small>Ya lo viste</small>' : ''}`, g); b.onclick = () => { sfx('good'); if (out) this.begin(true); else { if (this.race) this.leaveCosta(); this.pause(false); if (!this.free) this.setFree(true); } this.dest = q; this.pathT = 0; }; }
  }
  private appPiques(back: () => void) {
    const s = this.save, won = this.beaten, c = this.cel!.app('Piques en la Costa Verde', `<p>900 metros contra tres motorizados. El primero se lleva todo.</p><div class="lista"></div>`, back), l = c.querySelector<HTMLElement>('.lista')!;
    for (const g of GRUPOS) { const paid = won.includes(g.id), poor = !paid && s.cash < g.bet, best = s.rec.piques[g.id], b = el('button', 'it', `<span>${g.name}</span><small>${paid ? 'Hoy ya les ganaste: es por honor' : poor ? 'No te alcanza: corres sin apostar' : `Si ganas, ${soles(g.bet * 4)}`}${best ? `. Tu marca: ${best.toFixed(1)} s` : ''}</small><b>${paid || poor ? 'Gratis' : `S/ ${g.bet}`}</b>`, l); b.onclick = () => { if (this.state === 'title') this.begin(true); else this.pause(false); this.clearPerson(); this.order = undefined; this.toCosta(g, paid || poor ? 0 : g.bet); }; }
  }
  private appTrucos(back: () => void) { this.cel!.app('Piruetas', `<p>Variar multiplica hasta x10. Si te caes, pierdes el combo.</p><div class="moves">${LIST.map((m) => `<div class="${this.save.moves.includes(m.id) ? 'ok' : ''}"><b>${m.id}</b><small>${m.how[TOUCH ? 1 : 0]}</small></div>`).join('')}</div>`, back); }
  private appAyuda(back: () => void) {
    const K = TOUCH ? [['Izquierda', 'Arrastra para girar'], ['Acelera, Frena', 'Mantén presionado'], ['Truco', 'Toca para brincar, mantén para caballito'], ['Comer', 'Muerde el pedido y sale turbo'], ['Gritar', 'Te desahogas y recuperas paciencia']] : [['W y S', 'Acelera y frena'], ['A y D', 'Gira'], ['Espacio', 'Toca para brincar, mantén para caballito'], ['Q', 'Derrapa y suelta para salir con turbo'], ['C', 'Muerde el pedido y sale turbo'], ['H', 'Grita y recuperas paciencia'], ['Esc', 'Saca o guarda el celular']];
    this.cel!.app('Ayuda', `<dl class="teclas">${K.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p>Recoge el pedido y sigue las flechas. Mientras más rápido llegas, más estrellas y más propina. Con ${LIVES} pedidos perdidos se acaba el turno.</p><p>Pasarte la luz roja paga ${soles(RED_BONUS)}, pero si te ve un patrullero, te sigue.</p>`, back);
  }
  private appAjustes(back: () => void) {
    const s = this.save, out = this.state === 'title', c = this.cel!.app('Ajustes', '', () => { if (load()) store(s); back(); });
    for (const [n, k] of [['Música', 'music'], ['Sonidos', 'sfx']] as const) { const l = el('label', '', `<span>${n}</span>`, c), i = el('input', '', '', l); i.type = 'range'; i.min = '0'; i.max = '100'; i.value = String(s[k]); i.oninput = () => { s[k] = +i.value; this.applyPrefs(); }; }
    const row = <T,>(name: string, opts: [T, string][], get: () => T, set: (v: T) => void) => { const r = el('div', 'row', `<span>${name}</span>`, c), bs = opts.map(([v, t]) => { const b = el('button', 'alt', t, r); b.onclick = () => { set(v); this.applyPrefs(); mark(); }; return b; }), mark = () => bs.forEach((b, i) => b.classList.toggle('on', opts[i][0] === get())); mark(); };
    row('Manejo', [[true, 'Con ayuda'], [false, 'Libre']], () => s.assist, (v) => (s.assist = v)); row('Gráficos', [['auto', 'Auto'], ['baja', 'Baja'], ['alta', 'Alta']], () => s.quality, (v) => (s.quality = v as Save['quality']));
    if (!out) { const r = el('button', 'alt', 'Me quedé atascado: volver a la pista', c); r.onclick = () => { this.pause(false); this.rescue(); }; }
    else if (load()) { const n = el('button', 'alt', 'Empezar de cero', c); n.onclick = () => { if (!n.dataset.ok) { n.dataset.ok = '1'; n.textContent = 'Toca otra vez para borrar tu partida'; return; } const { music, sfx: fx, quality, assist } = s; this.save = { ...fresh(), music, sfx: fx, quality, assist }; store(this.save); this.fit(); this.title(false); }; }
  }
  private appTaller(back: () => void) {
    const s = this.save, c = this.cel!.app('Taller El Tío', '', back), ok = this.state === 'title' || !this.order; if (!ok) { el('p', '', 'Termina tu pedido y pasa por el taller.', c); } this.garage(c, () => this.appTaller(back), ok); void s;
  }
  /** Lista de motos y maletas; se usa en el celular y al terminar el turno. */
  private garage(c: HTMLElement, redraw: () => void, ok = true) {
    const s = this.save, n = nivelDe(s), box = el('div', 'shop', '<section><h3>Moto</h3></section><section><h3>Maleta</h3></section>', c), [A, B] = box.querySelectorAll('section');
    [0, 1, 3, 2, 4].forEach((i) => { const m = MOTOS[i], own = s.motos.includes(i), need = nivelMoto(i), lock = !own && need > n, b = el('button', 'it' + (i === s.moto ? ' mine' : ''), `<span>${m.name}</span><small>${lock ? `Se abre en "${NIVELES[need].name}"` : m.note}</small><b>${i === s.moto ? 'En uso' : own ? 'Usar' : lock ? `${NIVELES[need].pts} puntos` : 'S/ ' + m.price}</b>`, A); b.disabled = !ok || i === s.moto || lock || (!own && s.cash < m.price); b.onclick = () => { if (!own) { s.cash -= m.price; s.motos.push(i); sfx('achievement'); } else sfx('click'); s.moto = i; this.fit(); store(s); redraw(); }; });
    BAGS.forEach((m, i) => { const b = el('button', 'it' + (i === s.bag ? ' mine' : ''), `<span>${m.name}</span><small>${m.note}</small><b>${i === s.bag ? 'Tuya' : i < s.bag ? 'Vendida' : 'S/ ' + m.price}</b>`, B); b.disabled = !ok || i <= s.bag || s.cash < m.price; b.onclick = () => { s.cash -= m.price; s.bag = i; this.fit(); sfx('achievement'); store(s); redraw(); }; });
  }
  private intro() {
    this.state = 'card'; const c = this.card(`<h2>Épale, soy ${HERO_NAME}</h2><p>Llegué a Lima con una moto prestada por la vida y una maleta con más cinta que tela.</p><p>Quiero juntar <b>${soles(TICKET)}</b> para el pasaje de mi mamá. La app ${APP} dice que soy "socio". Socio de qué, no sé.</p>`);
    const b = el('button', 'go', 'Sacar el celular', c); b.focus(); b.onclick = () => { this.close(); this.state = 'title'; this.phone(); };
  }
  private begin(free = false) {
    this.close(); this.shutCel(); this.titleEl?.remove(); this.titleEl = undefined; this.leaveCosta(false); const s = this.save; this.day = { gross: 0, reds: 0, bites: 0, bribes: 0, orders: 0, refunds: 0, tricks: 0 }; this.lost = 0; this.retos = free ? [] : retosDe(s.day); this.moved.clear(); this.places0.clear(); this.streak = 0; this.seen.clear(); this.tricks.reset(); this.place = ''; this.hour = SHIFT.from; this.offerEl?.remove(); this.offerEl = undefined; this.free = free; this.dest = undefined; this.patience = 100; this.order = undefined; this.offers = []; this.crossing = '';
    if (this.leaving) { this.leaving.c.dispose(); this.leaving = undefined; } this.police.end(); this.police.post(free ? 0 : this.cops, START.x, START.z); this.knock.reset(); this.hud.hush();
    this.moto.place(START.x - 5.6, START.z, START.h, -0.12); this.yaw = START.h; this.dist = 5; this.traffic.scatter(START.x, START.z); this.sky.set(this.hour); setMusicMode('game'); this.state = 'ride'; this.paused = false; this.hud.visible(true); this.pads?.show(true); store(s);
    if (free) this.hud.toast('Lima es tuya. Para que te guíe el GPS, saca el celular y entra a Zonas.', 5);
    else if (s.day === 1 && !s.orders) { this.accept(this.makeOrder(RESTS[1], undefined, 215, 290)); this.hud.toast(TOUCH ? 'Tu primer pedido. Sigue las flechas antes de que se acabe el tiempo.' : 'Tu primer pedido. Acelera con W, gira con A y D, y llega antes de que se acabe el tiempo.', 6); }
    else { this.offer(); this.hud.toast(`Día ${s.day}. Hay ${this.cops} patrulleros en la calle y tres retos nuevos en tu celular.`, 5); }
  }
  private get cops() { return Math.min(8, 2 + this.save.day); }
  /** Sacar el celular detiene el juego. */
  pause(on: boolean) {
    if (on && this.state !== 'ride') return; this.paused = on; this.pads?.show(!on); if (!on) { this.close(); this.shutCel(); this.hud.visible(true); store(this.save); return; }
    this.keys.clear(); this.shut(); if (!this.order && !this.free) this.offerT = Math.max(this.offerT, 3); this.hud.visible(false); engineSound(false, 0, 0, false); sirenSound(0); this.phone();
  }
  /** Anota avance en los retos del turno. */
  private reto(id: Hecho, k = 1, set = false) {
    if (this.free) return; const q = avanza(this.retos, id, k, set); if (!q) return; if (q.done < q.n) return;
    this.save.rec.retos++; this.pay(q.pay, 'reto cumplido'); this.hud.reto(q.text, '¡Listo!', true); sfx('achievement'); if (this.retos.every((t) => t.done >= t.n)) { setTimeout(() => { this.pay(PLENO, '¡los tres retos!'); }, 1500); } store(this.save);
  }
  private applyPrefs() { const s = this.save; setVolumes(s.music, s.sfx); this.res = s.quality === 'baja' ? 0.65 : 1; this.post.tier = s.quality === 'baja' ? 0 : TOUCH ? (s.quality === 'alta' ? 1 : 0) : 2; const size = s.quality === 'baja' || TOUCH ? 1024 : 2048, sh = this.sky.sun.shadow; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.map?.dispose(); sh.map = null; } this.resize(); }
  resize() { const w = innerWidth, h = innerHeight, cap = this.save.quality === 'alta' ? 2 : 1.25; this.renderer.setPixelRatio(Math.min(devicePixelRatio, cap) * this.res); this.renderer.setSize(w, h, false); this.post.size(); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  private fit() { this.moto.dress(MOTOS[this.save.moto].shape, this.save.bag, this.save.moto); this.moto.stats = MOTOS[this.save.moto].stats; }
  /** Consejo que sale una sola vez en toda la partida. */
  private tip(id: string, text: string, sec = 5.5) { if (this.save.tips.includes(id)) return false; this.hud.toast(text, sec, () => { if (!this.save.tips.includes(id)) this.save.tips.push(id); }); return true; }
  private pay(n: number, label = '') { this.save.cash = Math.max(0, Math.round((this.save.cash + n) * 100) / 100); if (n > 0) this.day.gross += n; this.hud.float(`${n > 0 ? '+' : '-'}S/ ${Math.abs(n).toFixed(2)}${label ? ' ' + label : ''}`, n < 0); sfx(n > 0 ? 'coin' : 'bad'); }
  private feel(d: number) { this.patience = THREE.MathUtils.clamp(this.patience + d, 0, 100); }
  private rate(n: number) { const s = this.save; s.stars = THREE.MathUtils.clamp(s.stars + (n - s.stars) * 0.2, 1, 5); }

  // ---------- Pedidos ----------
  /** El reloj aprieta un poco más cada día; el primer pedido de todos es más suave. */
  private get rush() { const s = this.save; return s.orders ? Math.max(0.8, 1 - (s.day - 1) * 0.03) : 1.25; }
  /** Pedido con una ruta de entre lo y hi metros. */
  private get open() { const n = nivelDe(this.save); return (x: number, z: number) => zonaDe(district(x, z)) <= n; }
  private makeOrder(rest = pick(RESTS), drop?: Drop, lo = 230, hi = 700): Order {
    const free = this.open, all = DROPS.filter((d) => free(d.x, d.z) || d === drop).map((d) => ({ d, m: pathLen(route(rest.x, rest.z, d.x, d.z)) })), ok = all.filter((q) => q.m >= lo && q.m <= hi), star = all.filter((q) => q.d.star && !this.seen.has(q.d.star) && q.m > lo * 0.7 && q.m < hi * 1.25), q = drop ? all.find((a) => a.d === drop)! : pick(star.length && Math.random() < 0.6 ? star : ok.length ? ok : all.filter((a) => a.m > 200).length ? all.filter((a) => a.m > 200) : all);
    const m = q.m, o: Order = { rest, food: pick(rest.foods), drop: q.d, client: pick(CLIENTS), pay: Math.round((3.6 + m * 0.02 + Math.random() * 1.4) * (1 + NIVELES[Math.max(0, zonaDe(district(q.d.x, q.d.z)))].extra) * 10) / 10, limit: (15 + m / 5.3) * this.rush, wait: 60, t: 0, m, got: false, state: 100, bites: 0, seen: 0, reds: 0, moved: false, trick: this.save.orders > 2 && Math.random() < 0.16 }; if (o.drop.star === 'cerro') { o.pay += 2; o.limit += 8; } return o;
  }
  /** Lugares famosos que ya visitó en este turno, para repartir los pedidos. */ private seen = new Set<string>(); private onDeck = false;
  private toRest(r: Rest) { return pathLen(route(this.moto.pos.x, this.moto.pos.z, r.x, r.z)); }
  offer() {
    this.offerT = 22; const far = Math.random() < 0.5, by = RESTS.filter((r) => this.open(r.x, r.z)).map((r) => ({ r, a: this.toRest(r) })).filter((q) => q.a > 45).sort((p, q) => p.a - q.a).slice(0, 4), o = this.makeOrder(pick(by).r, undefined, far ? 390 : 220, far ? 680 : 360); this.offers = [o];
this.menu('Te cayó un pedido', [[`<b>${o.rest.name}</b><strong>${soles(o.pay)}</strong><small>${district(o.drop.x, o.drop.z)}, ${Math.round(o.m / 10) * 10} m. Toca para aceptar</small>`, () => this.accept(o)], ['<b>No</b>', () => { this.shut(); this.offerT = 30; }]], 'nuevo'); sfx('msg');
  }
  /** Panel chico de opciones sobre el juego; con teclado se elige por número. */
  private menu(title: string, ops: [string, () => void][], cls = '') { this.offerEl?.remove(); const p = (this.offerEl = el('div', 'offer ' + cls, `<h3>${title}</h3>`)); ops.forEach(([h, go], i) => { const b = el('button', i && !cls ? 'soft' : '', TOUCH ? h : h.replace('<b>', `<b>${i + 1}. `), p); b.onclick = go; }); }
  private shut() { this.offerEl?.remove(); this.offerEl = undefined; this.offers = []; }
  private setFree(on: boolean) {
    this.shut(); this.free = on; if (!on && !this.retos.length) this.retos = retosDe(this.save.day); this.dest = undefined; this.pathT = 0; this.tricks.reset(); this.police.end(); this.hud.setChase(null); sirenSound(0); this.clearPerson(); this.order = undefined; this.police.post(on ? 0 : this.cops, this.moto.pos.x, this.moto.pos.z); sfx('click');
    if (!on) this.offerT = 0.6;
  }
  // ---------- Piques ----------
  /** Los que ya perdieron contigo hoy no vuelven a apostar. */
  private get beaten() { const s = this.save; if (s.piques.day !== s.day) s.piques = { day: s.day, won: [] }; return s.piques.won; }
  private toCosta(g: Grupo, bet: number) {
    this.shut(); this.dest = undefined; this.stopShift(); this.close(); sfx('engine');
    this.hud.fade('Costa Verde', () => { this.save.cash = Math.round((this.save.cash - bet) * 100) / 100; store(this.save); this.startRace(g, bet); }, 500);
  }
  startRace(g: Grupo, bet: number) {
    if (!this.costa) { const c = buildCosta(); this.costa = c.group; this.boxes.push(...c.boxes); this.scene.add(c.group); } this.costa.visible = true; this.dropRace();
    this.race = new Pique(g, bet, this.police.spare()); this.scene.add(this.race.group); this.police.end(); this.police.post(0, 0, 0); this.sky.costa(true); this.sky.set(17.35); this.hud.setChase(null);
    const [x, z] = costaP(0, 1.5); this.moto.place(x, z, costaH(0), -0.12); this.yaw = this.moto.h; this.dist = 5; this.tricks.reset(); this.gasT = 0; this.beep = 4; this.state = 'ride'; this.paused = false; this.hud.visible(true); this.pads?.show(true); this.safeT = 1;
    if (!this.tip('salida', 'Truco de pique: acelera justo cuando sale el ¡YA! y arrancas con turbo.', 3.4)) this.hud.quiet(); const r = pick(this.race.rivals); this.hud.say(pick(RETOS), () => new THREE.Vector3(r.car.x, 2.1, r.car.z), 2.6);
  }
  private dropRace() { if (!this.race) return; this.scene.remove(this.race.group); this.race = undefined; }
  /** De vuelta al malecón, o a donde empiece el turno. */
  private leaveCosta(place = true) { this.dropRace(); if (this.costa) this.costa.visible = false; this.sky.costa(false); this.hud.setChase(null); this.hud.setRace(null); sirenSound(0); if (!place) return; this.moto.place(PIQUES.x + 1, PIQUES.z + 5, 0, -0.12); this.yaw = 0; this.traffic.scatter(this.moto.pos.x, this.moto.pos.z); this.police.post(this.free ? 0 : this.cops, this.moto.pos.x, this.moto.pos.z); this.offerT = 6; this.pathT = 0; this.safeT = 2; }
  private backToLima() { this.close(); this.hud.fade('Lima', () => { this.leaveCosta(); this.state = 'ride'; this.paused = false; this.hud.visible(true); this.pads?.show(true); }, 400); }
  private runRace(dt: number) {
    const R = this.race!, m = this.moto, n = Math.ceil(-R.t); if (R.t < 0) { if (n < this.beep && n <= 3) { this.beep = n; this.hud.count(String(n)); sfx('tick'); } }
    const was = R.t, ev = R.update(dt, m.pos.x, m.pos.z, m.speed, m.fall > 0 || this.safeT > 1, (r) => { const t = pick(PICAS); this.hud.say(t, () => new THREE.Vector3(r.car.x, 2.1, r.car.z), 2); voice(t, 1.2); });
    if (was < 0 && R.t >= 0) { this.hud.count('¡YA!'); sfx('whistle'); if (this.gasT > 0 && this.gasT < 0.7) { this.turbo(2.2); this.hud.float('¡Salida perfecta!'); } }
    sirenSound(R.heat); if (R.cop!.on && !R.done) this.tip('batida', '¡Batida! El patrullero viene barriendo. Si te alcanza, pierdes la apuesta.', 4);
    if (ev) this.endRace(ev === 'preso');
  }
  private endRace(caught: boolean) {
    const R = this.race!, s = this.save, g = R.g, pos = R.place, win = !caught && pos === 1, back = caught ? 0 : win ? R.bet * 4 : pos === 2 ? R.bet : 0, t = `${Math.floor(R.t / 60)}:${(R.t % 60).toFixed(1).padStart(4, '0')}`; this.stopShift(); this.hud.setRace(null); this.hud.setChase(null);
    s.cash = Math.round((s.cash + back) * 100) / 100; if (win && R.bet) this.beaten.push(g.id); const mark = s.rec.piques[g.id], fast = !caught && (!mark || R.done < mark); if (fast) s.rec.piques[g.id] = R.done; if (win) this.reto('pique'); store(s); sfx(win ? 'achievement' : caught ? 'error' : pos === 2 ? 'success' : 'bad'); if (win) { sfx('crowd'); }
    const list = R.rivals.map((r) => ({ n: r.name, d: r.done || 1e6 - r.s })); if (!caught) list.push({ n: `${HERO_NAME} (tú)`, d: R.done }); list.sort((a, b) => a.d - b.d);
    const c = this.card(`<h2${caught ? ' class="ko"' : ''}>${caught ? '¡Te agarró la batida!' : win ? '¡Primero!' : `Llegaste ${pos}.º`}</h2><p>${caught ? 'Dijiste que estabas repartiendo. "¿A cien por hora y sin pedido?", preguntó el policía.' : win ? 'Los demás dicen que tenían la llanta baja. Los tres.' : pos === 2 ? 'Segundo: te devuelven tu apuesta y te invitan media gaseosa.' : 'Hay que variar las piruetas: cada combo es turbo.'}</p><dl>${list.map((q, i) => `<dt>${i + 1}. ${q.n}</dt><dd>${q.d < 1e5 ? q.d.toFixed(1) + ' s' : 'en camino'}</dd>`).join('')}${R.bet ? `<dt class="tot">${back > R.bet ? 'Ganancia' : back ? 'Saliste tablas' : 'Perdiste'}</dt><dd class="tot">${soles(back - R.bet)}</dd>` : `<dt class="tot">Tu tiempo</dt><dd class="tot">${caught ? '-' : t}</dd>`}${fast ? `<dt>${mark ? '¡Récord! Antes' : 'Tu primera marca'}</dt><dd>${(mark ?? R.done).toFixed(1)} s</dd>` : ''}</dl>`);
    const paid = this.beaten.includes(g.id) || s.cash < g.bet, b = el('button', 'go', paid ? 'Otra vez, por honor' : `Revancha, S/ ${g.bet}`, c); b.focus(); b.onclick = () => { this.close(); this.toCosta(g, paid ? 0 : g.bet); }; const q = el('button', 'alt', 'Volver a Lima', c); q.onclick = () => this.backToLima();
  }

  accept(o: Order) { this.offerEl?.remove(); this.offerEl = undefined; this.offers = []; this.order = o; o.wait = (18 + this.toRest(o.rest) / 5) * this.rush; o.t = 0; this.lastStars = 5; this.pathT = 0; this.police.follow((o.rest.x + o.drop.x) / 2, (o.rest.z + o.drop.z) / 2); sfx('good'); }
  private pickUp(o: Order) {
    o.got = true; o.t = 0; this.pathT = 0; this.lastStars = 5; sfx('success'); this.hud.toast(`Llevas: ${o.food.name}. ¡Corre a ${district(o.drop.x, o.drop.z)}!`, 2.8); this.spawnClient(o);
  }
  /** Se acabó el tiempo: pedido perdido. Al tercero, pierdes el turno. */
  private fail(o: Order) {
    this.lost++; this.rate(1); this.feel(-15); this.hud.quiet(); if (this.lost < LIVES) this.hud.splash(0, 'Pedido perdido'); sfx('error'); this.clearPerson(); this.order = undefined; this.tricks.reset(); store(this.save);
    if (this.lost >= LIVES) { this.gameOver(); return; } this.hud.toast(`${o.got ? `${o.client.name}: ${pick(LOST)}` : `${o.rest.name} le dio el pedido a otro.`} ${this.lost === LIVES - 1 ? 'Si pierdes uno más, te bloquean.' : `Llevas ${this.lost} de ${LIVES} perdidos.`}`, 5); this.checkStars(); this.offerT = 2.5;
  }
  private gameOver() {
    this.stopShift(); this.police.end(); const s = this.save, D = this.day, cut = Math.round(Math.min(s.cash, D.gross * 0.5) * 10) / 10; s.cash = Math.max(0, s.cash - cut); s.stars = Math.max(3.4, s.stars); store(s); sfx('error');
    const c = this.card(`<h2 class="ko">¡Perdiste!</h2><p>Se te fueron ${LIVES} pedidos y ${APP} te bloqueó la cuenta "por tu bienestar, socio".</p><dl><dt>Entregas que sí llegaron</dt><dd>${D.orders}</dd><dt>Ganado hoy</dt><dd>${soles(D.gross)}</dd><dt>La app se queda con la mitad</dt><dd>${soles(-cut)}</dd></dl><p>Consejo de la calle: las rutas cortas dan más tiempo para equivocarse.</p>`);
    const b = el('button', 'go', `Repetir el día ${s.day}`, c); b.focus(); b.onclick = () => { this.close(); this.hud.fade(`Día ${s.day}`, () => this.begin()); }; const t = el('button', 'alt', 'Pasar por el taller', c); t.onclick = () => this.shop();
  }
  private spawnClient(o: Order) {
    this.clearPerson(); const r = rng(o.client.name.length * 77 + 3), l = randomLook(r); l.body = o.client.f ? 'f' : 'm'; l.hairStyle = o.client.f ? pick([3, 4]) : pick([0, 1, 5]); if (o.client.id === 'nelly') { l.hair = HAIRS[5]; l.hairStyle = 4; l.glasses = true; }
    this.person = new Character(l, o.client.id === 'fit' ? 1.12 : 1); this.person.root.position.set(o.drop.cx, groundY(o.drop.cx, o.drop.cz), o.drop.cz); this.person.root.rotation.y = Math.atan2(o.drop.x - o.drop.cx, o.drop.z - o.drop.cz); this.scene.add(this.person.root);
  }
  private clearPerson() { this.person?.dispose(); this.person = undefined; }
  get suspicion() { const o = this.order; return o?.got ? Math.min(98, SUSPICION[Math.min(5, o.bites)] * BAGS[this.save.bag].hide + o.seen * 22) : 0; }

  private runOrder(dt: number) {
    const o = this.order, m = this.moto, slow = Math.abs(m.speed) < 4.5 && !m.fall && !m.air, d = (x: number, z: number) => Math.hypot(m.pos.x - x, m.pos.z - z);
    if (this.free) { const q = this.dest; if (q && d(q.x, q.z) < q.r) { this.visited.add(q.id); this.dest = undefined; sfx('achievement'); this.hud.toast(q.say, 6); } return; }
    if (!o) { if (this.hour >= SHIFT.to) { if (!this.police.chaser) this.endDay(); return; } this.offerT -= dt; if (this.offerT < 0 && !this.police.chaser && !this.offerEl) this.offer(); return; }
    if (!o.got) { o.t += dt; if (d(o.rest.x, o.rest.z) < 3.9 && slow) this.pickUp(o); else if (o.t > o.wait) this.fail(o); else this.countdown(o.wait - o.t, dt); return; }
    o.t += dt; const n = starsAt(o.t / o.limit); if (n < this.lastStars) { this.lastStars = n; sfx('bad'); this.hud.dropStar(); } if (o.t >= o.limit) { if (!this.police.chaser) { this.fail(o); return; } o.t = o.limit; } else this.countdown(o.limit - o.t, dt);
    if (o.trick && !o.moved && d(o.drop.x, o.drop.z) < 16) {
      // El clásico "ay, no, estoy a la vuelta"
      o.moved = true; const alt = DROPS.filter((q) => q !== o.drop && Math.hypot(q.x - o.drop.x, q.z - o.drop.z) < 95), from = o.drop; o.drop = pick(alt); o.limit += 8 + pathLen(route(from.x, from.z, o.drop.x, o.drop.z)) / 5; this.spawnClient(o); this.pathT = 0; this.feel(-18); sfx('msg'); this.hud.toast(`${o.client.name}: "Ay, no, di mal la dirección. Estoy en ${o.drop.name}".`, 5); return;
    }
    if (d(o.drop.x, o.drop.z) < 3.9 && slow && !this.police.chaser) this.deliver(o);
  }

  /** Tictac en los últimos diez segundos. */
  private countdown(left: number, dt: number) { this.tickT -= dt; if (left < 10 && this.tickT < 0) { this.tickT = left < 4 ? 0.5 : 1; sfx('tick'); } }

  // ---------- Conversaciones ----------
  private ask(who: string, text: string, ops: Option[], pitch = 1, mad = false) {
    this.talkEl?.remove(); this.ops = ops; const p = (this.talkEl = el('div', 'talk')), w = el('div', 'who', '<small></small><span></span>', p); w.children[0].textContent = who; w.children[1].textContent = text;
    const g = el('div', 'ops', '', p); ops.forEach((o, i) => { const b = el('button', o.cls ?? '', `${TOUCH ? '' : `${i + 1}. `}${o.label}${o.sub ? `<small>${o.sub}</small>` : ''}`, g); b.disabled = !!o.off; b.onclick = () => this.choose(i); }); this.autoT = 0; if (pitch) voice(text, pitch, mad);
  }
  choose(i: number) { const o = this.ops[i]; if (!o || o.off) return; this.ops0 = this.ops; this.ops = []; sfx('click'); o.go(); }
  private openTalk(x: number, z: number) {
    const m = this.moto; m.vel.set(0, 0); m.rider.hand = 'bar'; this.eatT = 0; this.state = 'talk'; this.keys.clear(); this.pads?.show(false); this.hud.visible(false); this.hud.hush(); this.hud.quiet(); this.offerEl?.remove(); this.offerEl = undefined; engineSound(false, 0, 0, false); sirenSound(0);
    // Cámara de costado, por el lado que esté libre
    const a = new THREE.Vector3(x, 0, z), b = m.pos, mid = new THREE.Vector3((a.x + b.x) / 2, Math.max(0, b.y) + 1.25, (a.z + b.z) / 2), dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1; let best = -1;
    for (const s of [1, -1]) { const dir = new THREE.Vector3((-dz / L) * s + (dx / L) * 0.55, 0.26, (dx / L) * s + (dz / L) * 0.55).normalize(), want = 5.6 + Math.max(0, 1.2 - this.cam.aspect) * 3.4; let free = want; for (const q of this.near) if (q.y1 > 0.8) free = Math.min(free, ray(mid, dir, q, want)); if (free > best + 0.3) { best = free; this.camAt = mid.clone().addScaledVector(dir, Math.max(1.8, free - 0.25)); } }
    this.camLook = mid; this.camLook.y += this.cam.aspect < 0.8 ? -1.45 : -0.95; this.look.copy(this.camLook); this.cam.position.copy(this.camAt!);
  }
  private closeTalk() { this.talkEl?.remove(); this.talkEl = undefined; this.ops = []; this.hud.hush(); this.camAt = undefined; this.state = 'ride'; this.hud.visible(true); this.pads?.show(true); this.safeT = 2.5; }
  private head(c: Character) { return () => c.root.position.clone().add(new THREE.Vector3(0, 1.85, 0)); }
  private mine = () => this.moto.pos.clone().add(new THREE.Vector3(0, 2.05, 0));

  deliver(o: Order) {
    if (o.drop.star) this.seen.add(o.drop.star);
    const c = o.client, P = this.person!, m = this.moto, ux = o.drop.x - o.drop.cx, uz = o.drop.z - o.drop.cz, ul = Math.hypot(ux, uz);
    // Se arrima a la vereda, de costado al cliente
    const along = Math.atan2(uz, -ux); m.place(o.drop.cx + (ux / ul) * 2.6, o.drop.cz + (uz / ul) * 2.6, Math.abs(angle(along - m.h)) < Math.PI / 2 ? along : along + Math.PI, groundY(o.drop.cx + (ux / ul) * 2.6, o.drop.cz + (uz / ul) * 2.6)); this.yaw = m.h;
    this.openTalk(o.drop.cx, o.drop.cz); P.root.rotation.y = Math.atan2(this.moto.pos.x - o.drop.cx, this.moto.pos.z - o.drop.cz); P.mode = 'idle';
    if (o.bites && Math.random() * 100 < this.suspicion) {
      P.mode = 'stand'; this.day.refunds++;
      this.ask(c.name, c.caught, EXCUSES.map((e) => ({ label: e.label, go: () => {
        const good = e.id === c.likes; this.hud.say(e.say, this.mine, 3, 'me'); P.mode = good ? 'cheer' : 'angry';
        if (good) this.settle(o, c.ok, 0.6, 4); else { this.feel(-14); this.rate(1); this.save.orders++; this.day.orders++; this.finish(o, c.mad, 0, 'No te pagó el pedido', true); }
      } })), c.pitch); return;
    }
    if (o.state < 35) { P.mode = 'angry'; this.settle(o, '¿Esto es comida o es puré? Parece que vino en lavadora.', 0, 2); return; }
    const over = this.patience <= 4, remark = pick(c.remarks), late = starsAt(o.t / o.limit) < 3; P.mode = 'stand'; this.feel(-6);
    this.ask(c.name, late ? 'Llegas tarde. ' + remark : remark, [
      { label: 'Gracias, que lo disfrute', sub: over ? 'Ya no te queda paciencia' : 'Cuidas tus estrellas', off: over, go: () => { P.mode = 'cheer'; this.settle(o, late ? 'Bueno, ya qué. Pasa.' : pick(['Ya, gracias.', 'Está bien, ve con cuidado.', 'Cinco estrellas, pues.']), late ? 0.4 : 1, 5); } },
      { label: 'Pedirle propina', sub: 'Puede salir bien o mal', off: over, cls: 'gray', go: () => { this.hud.say('¿Y algo para la gasolina, vale?', this.mine, 2.5, 'me'); const k = Math.random() < 0.5; P.mode = k ? 'cheer' : 'angry'; this.settle(o, k ? 'Toma, pues. No te acostumbres.' : '¡Qué confianzudo! Eso va en la reseña.', k ? 2.2 : 0, k ? 4 : 2); } },
      { label: 'Contestarle feo', sub: c.proud ? 'Te desahogas' : 'Te desahogas, bajan tus estrellas', cls: 'hot', go: () => {
        const t = pick(COMEBACKS), fun = c.proud && Math.random() < 0.55; this.moto.rider.hand = 'shake'; this.hud.say(t, this.mine, 3.4, 'mad'); voice(t, 1.05, true); this.feel(65); P.mode = fun ? 'cheer' : 'dodge';
        this.settle(o, fun ? '¡Jajaja! Me caes bien, toma.' : '¡Malcriado! ¡Una estrella!', fun ? 1.8 : 0, fun ? 5 : 1, true);
      } },
    ], c.pitch);
  }
  /** Calcula el pago. k multiplica la propina; las estrellas no pasan de las que dejó el tiempo. */
  private settle(o: Order, say: string, k: number, stars: number, hold = false) {
    const time = starsAt(o.t / o.limit), n = Math.min(stars, time), cut = n >= 3 ? 1 : n === 2 ? 0.75 : 0.5, left = Math.max(0, 1 - o.t / o.limit), base = o.pay * cut, tip = Math.round(o.client.tip * k * (0.5 + left * 1.8) * (o.state / 100) * (0.55 + this.save.stars / 9) * 10) / 10; stars = n; this.rate(n); this.save.orders++; this.day.orders++; this.streak++; this.reto('entrega'); this.reto('sincaer', this.streak, true); if (n >= 5) this.reto('cinco'); if (o.state > 90) this.reto('intacto'); if (o.bites) this.reto('mordida'); setTimeout(() => this.state === 'talk' && this.hud.splash(n, ['', 'Una y con las justas', 'Dos, por lástima', 'Tres, ni frío ni calor', '¡Cuatro!', '¡Cinco estrellas!'][n]), hold ? 1500 : 250);
    this.finish(o, say, base + tip, `${cut < 1 ? 'Pocas estrellas: te pagan menos. ' : ''}Pedido ${soles(base)}, propina ${soles(tip)}`, stars < 3, hold);
  }
  private finish(o: Order, say: string, total: number, note: string, bad: boolean, hold = false) {
    const P = this.person!; setTimeout(() => { if (this.state !== 'talk' || this.person !== P) return; this.hud.hush(); this.hud.say(say, this.head(P), 3.4); voice(say, o.client.pitch, bad); }, hold ? 1700 : 500); if (total) { this.pay(Math.round(total * 10) / 10); sfx('cash'); } else sfx('error');
    this.ask(note, total ? `Ganaste ${soles(total)}` : 'Este pedido fue gratis', [{ label: 'Seguir', go: () => { if (this.levelUp()) return; this.moto.rider.hand = 'bar'; this.order = undefined; this.leaving = { c: P, t: 6, h: P.root.rotation.y + Math.PI }; this.person = undefined; this.closeTalk(); store(this.save); this.checkStars(); if (this.hour < SHIFT.to) this.offer(); } }], 0, false); this.autoT = hold ? 4.6 : 3.4;
  }
  /** Nivel nuevo: lo cuenta antes de volver a la calle, con la moto detenida. Al tocar Seguir continúa lo que faltaba. */
  private levelUp() {
    const s = this.save, n = nivelDe(s); if (n <= s.nivel) return false; s.nivel = n; store(s); const q = NIVELES[n], next = this.ops0; sfx('achievement'); const m = q.moto === undefined ? '' : ` ${MOTOS[q.moto].name} ya está a la venta en el taller.`;
    this.ask(`Subiste de nivel: ${q.name}`, `${q.zona ? `Ya te mandan a ${q.zona}, y pagan más.` : 'Lima entera te conoce.'}${m}`, next, 0); return true;
  }
  private ops0: Option[] = [];
  private checkStars() { if (this.save.stars < 2.6) { this.save.stars = 3.2; this.pay(-8); this.hud.toast(`${APP} te suspendió por malas reseñas. Reactivarte costó S/ 8, "por tu bien, socio".`, 6); } }

  // ---------- Policía ----------
  private stopped() {
    const u = this.police.chaser!, m = this.moto, ran = this.police.time > 9, cop = pick(COPS), side = Math.atan2(u.x - m.pos.x, u.z - m.pos.z); let px = m.pos.x + Math.sin(side) * 2, pz = m.pos.z + Math.cos(side) * 2;
    if (Math.hypot(px - u.x, pz - u.z) < 2.2) { px = m.pos.x + Math.cos(m.h) * 1.9; pz = m.pos.z - Math.sin(m.h) * 1.9; }
    const O = officer(Math.floor(Math.random() * 99)); O.root.position.set(px, groundY(px, pz), pz); O.root.rotation.y = Math.atan2(m.pos.x - px, m.pos.z - pz); O.mode = 'stand'; this.scene.add(O.root); const old = this.person; this.person = O; if (old) old.root.visible = false;
    this.openTalk(px, pz); sfx('whistle'); let min = cop.min[0] + Math.random() * (cop.min[1] - cop.min[0]); if (ran) min *= 1.4; min += this.police.extra * 3; let tries = 0; const o = this.order, s = this.save;
    const done = (say: string, note: string, cost: number, happy: boolean) => {
      O.mode = happy ? 'cheer' : 'angry'; this.hud.say(say, this.head(O), 4); voice(say, cop.pitch, !happy); if (cost) this.pay(-Math.min(cost, s.cash)); store(s);
      this.ask(note, cost ? `Te costó ${soles(cost)}` : 'Te fuiste sin pagar', [{ label: 'Seguir', go: () => { O.dispose(); this.person = old; if (old) old.root.visible = true; this.police.end(); this.closeTalk(); if (this.police.units.filter((q) => q.mode === 'idle').length < 1) this.police.post(this.cops, m.pos.x, m.pos.z); } }], 0);
    };
    const fine = () => done('Papeleta firmada. Y maneje con cuidado.', 'Papeleta con descuento por pronto pago', Math.min(FINE, Math.max(6, s.cash)), false);
    const wait = (n: number) => { if (o?.got) o.t += n; };
    const menu = (line: string, mad = false) => {
      const bribe = (n: number): Option => ({ label: `Ofrecer S/ ${n}`, off: s.cash < n, go: () => {
        wait(3); this.hud.say(pick(['¿Y si arreglamos acá nomás, jefe?', 'Mire lo que se le cayó, mi capitán.', 'Para su gaseosa, jefe.']), this.mine, 2.6, 'me');
        if (cop.id === 'recto') { done('¿Me está ofreciendo dinero? Gracias, sonría a la cámara.', 'Era un policía honesto. Doble papeleta', Math.min(FINE * 1.5, s.cash), false); return; }
        if (n >= min) { s.bribes++; this.day.bribes += n; done(n > min * 2 ? 'Uy, generoso el joven. ¡Escolta para él!' : 'Acá no ha pasado nada. Siga, siga.', n > min * 1.8 ? 'Aceptaba menos, pero ya fue' : 'Buen ojo: era lo justo', n, true); return; }
        tries++; min *= 1.35; if (tries > 1) { fine(); return; } O.mode = 'angry'; menu(n < min * 0.5 ? '¿Con eso? Con eso ni el estacionamiento. ¡Me ofende!' : 'Mmm… casi, casi. Le falta cariño a esa oferta.', true);
      } });
      const ops = [bribe(5), bribe(12), bribe(20)];
      if (o?.got && o.bites < 5) ops.push({ label: 'Invitarle del pedido', sub: 'El cliente puede notarlo', cls: 'gray', go: () => { o.bites = Math.min(5, o.bites + 2); if (cop.id === 'hambre') done('¡Qué rico! Circule, joven, circule.', `Se comió ${o.food.bites[Math.max(0, o.bites - 1)]}`, 0, true); else { wait(4); tries++; min *= 1.15; O.mode = 'stand'; if (cop.id === 'recto' || tries > 1) fine(); else menu('Ya comí. Pero igual lo probé. ¿En qué estábamos?'); } } });
      ops.push({ label: 'Aceptar la papeleta', sub: `Hasta ${soles(FINE)}, sin sorpresas`, cls: 'gray', go: () => { if (cop.id === 'recto') done('Gracias por su honestidad. Se queda en advertencia.', 'Honestidad por honestidad', 6, true); else if (cop.id === 'apurado' && Math.random() < 0.6) done('¿Papeleta? ¡Son muchos papeles! Váyase, que empieza el partido.', 'Te salvó la selección', 0, true); else fine(); } });
      this.ask(s.bribes + s.orders > 25 ? 'Policía' : 'Policía. Lo que dice es la pista de lo que quiere', line, ops, cop.pitch, mad);
    };
    this.feel(-10); menu(cop.line);
  }
  private chase(x: number, z: number) { if (this.free) return; const u = this.police.witness(x, z); if (u) this.pursue(u); }
  private pursue(u: NonNullable<ReturnType<Police['witness']>>) {
    if (this.police.chaser) { this.police.extra++; return; } this.police.start(u); sfx('whistle'); this.hud.say('¡Alto ahí, joven!', () => new THREE.Vector3(u.x, 2.6, u.z), 2.4); this.tip('huida', 'Te vio la policía. Piérdela por el parque o las veredas, o para y negocia.', 5);
  }
  private runPolice(dt: number) {
    const m = this.moto, P = this.police, r = P.update(dt, m.pos.x, m.pos.z, Math.min(17.2, 11.2 + this.save.day * 0.35 + MOTOS[this.save.moto].shape * 1.4)), u = P.chaser;
    if (!u) { this.hud.setChase(null); sirenSound(0); return; }
    const d = Math.hypot(u.x - m.pos.x, u.z - m.pos.z); this.hud.setChase('Policía', `a ${Math.round(d)} m`); sirenSound(THREE.MathUtils.clamp(1.15 - d / 60, 0.1, 1));
    if (r === 'caught' && m.fall <= 0) this.stopped();
    else if (r === 'lost' || r === 'bored') { P.end(); this.hud.setChase(null); this.feel(12); this.reto('perder'); sfx('achievement'); this.hud.toast(r === 'bored' ? 'El patrullero se quedó sin gasolina. Clásico.' : '¡Los perdiste! Eso fue de película, chamo.', 4); }
  }

  // ---------- Trampas ----------
  /** Cruzar en rojo paga, pero alguien puede estar mirando. */
  private runReds() {
    const m = this.moto, q = { i: RX.findIndex((x) => Math.abs(m.pos.x - x) < 6.2), j: RZ.findIndex((z) => Math.abs(m.pos.z - z) < 6.2) }, now = q.i >= 0 && q.j >= 0 && hasSignal(q.i, q.j) ? q.i + ',' + q.j : '';
    if (now && now !== this.crossing && Math.abs(m.speed) > 2) {
      const x = RX[q.i], z = RZ[q.j];
      if (signalFor(Math.abs(m.pos.z - z) > Math.abs(m.pos.x - x), this.clock) === 0) {
        this.save.reds++; this.day.reds++; if (this.order) { this.order.reds++; this.pay(RED_BONUS, '¡en rojo!'); } this.reto('rojo'); this.feel(2); if (this.tricks.on) this.tricks.hit('En rojo', 30);
        if (this.traffic.cars.some((t) => Math.hypot(t.x - m.pos.x, t.z - m.pos.z) < 16)) sfx('honk'); this.chase(x, z);
      }
    }
    this.crossing = now;
    if (!now && this.order && !this.save.tips.includes('rojo')) { const ns = Math.abs(Math.cos(m.h)) > 0.7, f = Math.sign(ns ? Math.cos(m.h) : Math.sin(m.h)), a = ns ? m.pos.z : m.pos.x; if (onRoad(m.pos.x, m.pos.z) && signalFor(ns, this.clock) === 0 && (ns ? RZ : RX).some((r) => (r - a) * f > 8 && (r - a) * f < 26)) this.tip('rojo', `Semáforo en rojo: si te lo pasas ganas ${soles(RED_BONUS)}. Mira que no haya patrullero en la esquina.`, 5.5); }
  }
  /** Hay alguien cerca que te ve comer. */
  private watcher() { const p = this.moto.pos; for (const q of this.peds.list) if (q.c.root.visible && Math.hypot(q.c.root.position.x - p.x, q.c.root.position.z - p.z) < 8.5) return q.c; const o = this.order; return this.person && o?.got && Math.hypot(o.drop.cx - p.x, o.drop.cz - p.z) < 24 ? this.person : null; }
  eat() {
    const o = this.order; if (this.eatT > 0 || this.moto.fall) return; if (!o?.got) { this.hud.toast('Todavía no llevas comida.', 1.8); return; } if (o.bites >= 5) { this.hud.toast('Ya casi no queda nada, chamo. Ten vergüenza.', 2.2); return; }
    const what = o.food.bites[o.bites]; o.bites++; this.save.bites++; this.day.bites++; this.eatT = 1.3; this.moto.biteColor(o.food.color); this.moto.rider.hand = 'eat'; this.turbo(BITE); this.feel(7); sfx('eat'); this.hud.float(`¡Turbo! Te comiste ${what}`); if (this.showing) this.tricks.hit('Bocado al vuelo', 90);
    const w = this.watcher(); if (w) { o.seen++; const t = pick(WITNESS); this.hud.say(t, this.head(w), 2.6); voice(t, 1.2, true); sfx('yell'); }
  }
  private turbo(sec: number) { this.moto.boost = Math.max(this.moto.boost, sec); this.boostMax = this.moto.boost; } private boostMax = 1;
  shout() { if (this.shoutT > 0 || this.moto.fall) return; this.shoutT = this.showing ? 2 : 4; const t = pick(SHOUTS); this.moto.rider.hand = 'shake'; this.eatT = Math.max(this.eatT, 1.6); this.hud.say(t, this.mine, 2.6, 'me'); voice(t, 1.05, true); sfx('honk'); this.feel(9); if (this.showing) this.tricks.hit('Sin manos', 80); }
  /** Está en plena pirueta: comer o gritar ahora cuenta como truco. */
  private get showing() { return this.moto.air || this.moto.wheelie > WHEELIE.from; }
  private rescue() {
    if (this.race) { const [x, z] = costaP(Math.max(0, this.race.s), 0); this.moto.place(x, z, costaH(this.race.s), -0.12); this.yaw = this.moto.h; this.safeT = 2; return; }
    const c = this.moto.pos; let bx = 0, bz = 0, bd = 1e9, ns = true; const mid = (v: number, a: number[]) => { const k = Math.max(0, Math.min(a.length - 2, Math.floor((v - a[0]) / 64))); return THREE.MathUtils.clamp(v, a[k] + 16, a[k + 1] - 16); }; for (const [x, z, v] of [...RX.map((r) => [r, mid(c.z, RZ), true] as const), ...RZ.map((r) => [mid(c.x, RX), r, false] as const)]) { const d = Math.hypot(x - c.x, z - c.z); if (d < bd) { bd = d; bx = x; bz = z; ns = v; } }
    this.moto.place(bx + (ns ? -3 : 0), bz + (ns ? 0 : 3), ns ? 0 : Math.PI / 2, -0.12); this.yaw = this.moto.h; this.safeT = 2; this.hud.toast('Moto de vuelta en la pista', 2);
  }
  private hurt(n: number) { const o = this.order; if (o?.got && n > 0) o.state = Math.max(0, o.state - n * BAGS[this.save.bag].dmg); }

  // ---------- Fin del día ----------
  private stopShift() { this.state = 'card'; this.pads?.show(false); this.hud.visible(false); this.hud.hush(); this.hud.quiet(); this.offerEl?.remove(); this.offerEl = undefined; engineSound(false, 0, 0, false); sirenSound(0); this.tricks.reset(); this.moto.vel.set(0, 0); }
  private endDay() {
    this.stopShift(); const s = this.save, D = this.day, fee = Math.round(D.gross * 0.1 * 10) / 10, gas = Math.min(5, s.cash); s.cash = Math.max(0, s.cash - fee - gas); const net = D.gross - fee - gas, rec = net > s.best; if (rec) s.best = net; const ok = this.retos.filter((q) => q.done >= q.n).length;
    const c = this.card(`<h2>Fin del turno, día ${s.day}</h2><dl><dt>${D.orders} ${D.orders === 1 ? 'pedido' : 'pedidos'} y propinas</dt><dd>${soles(D.gross - D.tricks)}</dd>${D.tricks ? `<dt>Piruetas, la gente te tiró monedas</dt><dd>${soles(D.tricks)}</dd>` : ''}<dt>Comisión de ${APP} "por la oportunidad"</dt><dd>${soles(-fee)}</dd><dt>Gasolina</dt><dd>${soles(-gas)}</dd>${D.bribes ? `<dt>Gaseosas para la policía (ya pagadas)</dt><dd>${soles(-D.bribes)}</dd>` : ''}<dt class="tot">${rec ? 'Tu mejor día' : 'Ganancia'}</dt><dd class="tot">${soles(net)}</dd></dl><p>Retos cumplidos: ${ok} de 3. Estrellas: ${s.stars.toFixed(1)}. ${nivelDe(s) < 4 ? `Te faltan ${NIVELES[nivelDe(s) + 1].pts - puntos(s)} puntos para "${NIVELES[nivelDe(s) + 1].name}".` : ''}</p>`);
    s.day++; store(s); sfx('success'); const b = el('button', 'go', 'Ir al taller', c); b.focus(); b.onclick = () => this.shop();
  }
  shop() {
    this.state = 'card'; const s = this.save, draw = () => {
      const c = this.card(`<h2>Taller El Tío</h2><p>Tienes <b>${soles(s.cash)}</b></p>`, true); this.garage(c, draw);
      if (!s.won) { const v = el('div', 'save', `<span>Pasaje de mi mamá: S/ ${Math.floor(Math.min(s.cash, TICKET))} de ${TICKET}</span><div class="bar"><i style="width:${Math.min(100, (s.cash / TICKET) * 100)}%"></i></div>`, c); if (s.cash >= TICKET) { const b = el('button', 'go', 'Comprar el pasaje', v); b.onclick = () => { s.cash -= TICKET; s.won = true; store(s); this.ending(); }; } }
      const go = el('button', 'go', `Empezar el día ${s.day}`, c); go.onclick = () => { this.close(); this.hud.fade(`Día ${s.day}`, () => this.begin()); };
    }; draw();
  }
  private ending() { sfx('bell'); const s = this.save, c = this.card(`<h2>¡Llegó mi mamá!</h2><p>En ${s.day - 1} días, ${s.orders} pedidos, ${s.reds} luces rojas y ${s.bites} mordidas que ella nunca va a saber.</p><p>Lo primero que preguntó: "¿Y tú estás comiendo bien, mijo?". Le dije que sí. Técnicamente, es verdad.</p>`), b = el('button', 'go', 'Seguir repartiendo', c); b.focus(); b.onclick = () => this.shop(); }

  // ---------- Simulación ----------
  update(dt: number) {
    if (this.paused) return; this.clock += dt; windTime.value += dt; const m = this.moto, F = m.pos, live = this.state === 'ride';
    this.near = this.boxes.filter((b) => b.x0 < F.x + 16 && b.x1 > F.x - 16 && b.z0 < F.z + 16 && b.z1 > F.z - 16);
    if (live && this.race) { this.hurtT -= dt; this.safeT -= dt; this.shoutT -= dt; this.ride(dt); }
    else if (live) { if (!this.free) this.hour = Math.min(SHIFT.to, this.hour + (dt * (SHIFT.to - SHIFT.from)) / SHIFT.sec); if (this.free) { this.freeHour += (dt * this.freeDir * (SHIFT.to - SHIFT.from)) / SHIFT.sec; if (this.freeHour > 20 || this.freeHour < 13) this.freeDir = this.freeHour > 20 ? -1 : 1; } this.sky.set(this.free ? this.freeHour : this.hour); this.hurtT -= dt; this.safeT -= dt; this.shoutT -= dt; this.ride(dt); }
    else { if (this.state === 'talk') m.vel.set(0, 0); m.update(dt, { gas: 0, steer: 0, drift: false }, [], groundY); }
    if (this.autoT > 0 && this.state === 'talk') { this.autoT -= dt; if (this.autoT <= 0) this.choose(0); }
    if (this.eatT > 0 && live) { this.eatT -= dt; if (this.eatT <= 0) m.rider.hand = 'bar'; }
    const obst = [0.5, -0.4].map((o) => ({ x: F.x + Math.sin(m.h) * o, z: F.z + Math.cos(m.h) * o, r: 0.5 })); if (this.police.chaser) obst.push({ x: this.police.chaser.x, z: this.police.chaser.z, r: 1.2 });
    if (!enCosta(F.x)) { this.traffic.update(dt, this.clock, obst, this.yaw, TRAFFIC, (t) => { if (Math.hypot(t.x - F.x, t.z - F.z) < 28) sfx('honk'); });
    this.peds.update(dt, { x: F.x, z: F.z, vx: m.vel.x, vz: m.vel.y }, F.x, F.z, () => sfx('yell')); } this.knock.update(dt, this.near); this.knock.show(F.x, F.z, TOUCH ? 60 : 110); this.city.signals.set(this.clock); this.city.update(dt, F.x, F.z, VIEW);
    this.skids.update(dt, live && !m.air && (m.slip > 1.4 || m.stoppie > 0.25 || (this.drifting && m.speed > 5)), F.x, F.z, m.h, Math.abs(m.speed)); this.person?.update(dt);
    if (this.leaving) { const l = this.leaving, r = l.c.root; l.t -= dt; r.rotation.y += angle(l.h - r.rotation.y) * Math.min(1, dt * 6); const nx = r.position.x + Math.sin(r.rotation.y) * 1.3 * dt, nz = r.position.z + Math.cos(r.rotation.y) * 1.3 * dt; if (Math.abs(groundY(nx, nz) - r.position.y) < 0.3) { r.position.x = nx; r.position.z = nz; } l.c.mode = 'walk'; l.c.speed = 1.3; l.c.update(dt); if (l.t < 0 || this.boxes.some((b) => b.y1 > 1 && r.position.x > b.x0 && r.position.x < b.x1 && r.position.z > b.z0 && r.position.z < b.z1)) { l.c.dispose(); this.leaving = undefined; } }
    if (live && this.race) { this.runTricks(dt); this.runRace(dt); if (this.state === 'ride') this.body(dt); }
    else if (live) { this.runReds(); this.runPolice(dt); if (this.state === 'ride') this.runOrder(dt); if (this.state === 'ride') { this.runTricks(dt); this.body(dt); this.zone(dt); } } this.exhaust(dt);
    this.hud.tick(dt, live && Math.abs(m.speed) > 2.2); this.camera(dt); this.interface(dt); this.hud.updateBubbles(dt, this.cam); this.sky.update(dt, F, this.cam.position); this.glow.set(this.sky.night); this.lights();
  }

  /** Vehículos con los que se puede chocar ahora. */ private get cars() { return this.race?.cars ?? this.traffic.cars; }
  private get drifting() { return this.auto || this.keys.has('KeyQ') || this.keys.has('ShiftLeft'); }
  /** Letrero del distrito al entrar. */
  private zone(dt: number) { this.placeT -= dt; if (this.placeT > 0) return; this.placeT = 0.5; const p = this.moto.pos, n = placeName(p.x, p.z); if (n !== this.place) { this.place = n; this.placeT = 3; this.places0.add(n); this.reto('barrio', this.places0.size, true); if (!TOUCH) this.hud.zone(n); } }

  // ---------- Piruetas ----------
  private runTricks(dt: number) {
    const m = this.moto, T = this.tricks, v = Math.abs(m.speed), wheel = m.wheelie > WHEELIE.from && v > 2.5; let busy = m.air;
    if (m.fall > 0) { this.streak = 0; if (T.on) { this.hud.float(T.worth >= 1 ? `Perdiste un combo de ${soles(T.worth)}` : 'Combo perdido', true); T.reset(); } this.hud.setCombo(null); return; }
    if (m.wheelie > WHEELIE.crash) { m.crash(0.4); this.safeT = 3; this.hurt(14); this.feel(-6); sfx('crash'); this.shake = 0.3; this.hud.say('¡Muy atrás, muy atrás!', this.mine, 2.2, 'me'); return; }
    this.sinceLand += dt;
    // El puente: la costumbre es pedir un deseo y cruzarlo sin respirar
    const deck = onPuente(m.pos.x, m.pos.z) && m.pos.y > -1; if (deck && !this.onDeck && v > 2) { T.hit('Suspiro', 60); this.hud.say(pick(['Pido un deseo: propina.', 'Sin respirar, sin respirar…', 'Que mi mamá no se entere de esto.']), this.mine, 2.4, 'me'); } this.onDeck = deck;
    if (inCerro(m.pos.x, m.pos.z)) this.tip('cerro', 'Subida brava: el Cerro San Cristóbal. Arriba está la cruz, y de bajada la moto corre sola.', 5);
    if (Math.hypot(m.pos.x - OVALO.x, m.pos.z - OVALO.z) < 20) this.tip('ovalo', 'El óvalo no tiene semáforo: rodéalo por la derecha y métete con fe.', 4.5);
    if (wheel) {
      // Culebrita: cambiar de lado en pleno caballito. Enganche: salir en caballito de un salto
      const side = Math.abs(m.steer) > 0.35 ? Math.sign(m.steer) : 0; if (side && this.snake && side !== this.snake) T.hit('Culebrita', 45); if (side) this.snake = side;
      if (this.sinceLand < 0.95) { this.sinceLand = 9; T.hit('Enganche', 60); }
    } else this.snake = 0;
    // Voló por encima de la valla del cerro
    if (m.over && !this.flying) { T.hit('Vuelo del cerro', 220, '¡Vuelo del cerro!'); this.hud.say(pick(['¡Atajo!', '¡Permiso, vecina!', '¡Mamáááá!']), this.mine, 2.4, 'me'); sfx('jump'); } if (m.techos > this.roofs) { T.hit('Por los techos', 40); sfx('boing'); this.shake = 0.15; this.hurt(3); if (Math.random() < 0.5) this.hud.say(pick(['¡Mi calamina!', '¡Oe, la ropa tendida!', '¡Ese es mi cuarto!']), () => this.moto.pos.clone().add(new THREE.Vector3(1.5, 0.6, 0)), 1.8, 'mad'); } if (m.flew > 0.9) { this.shake = 0.35; sfx('thud'); this.hurt(4); this.cheer(); } this.flying = m.over; this.roofs = m.techos;
    if (wheel) { T.hold('Caballito', 42, dt); busy = true; this.reto('caballito', dt); this.hurt(dt * 1.1); const u = this.police.near(m.pos.x, m.pos.z, 26); if (u && !this.police.chaser) { this.pursue(u); this.hud.toast('Un policía te vio en caballito. No le gustó.', 3); } }
    if (m.stoppie > 0.3) { T.hold('Invertido', 75, dt); busy = true; }
    if (m.superman > 0.6) T.hold('Superman', 130, dt);
    if (!m.air && this.drifting && m.slip > 2.2 && v > 6) { T.hold('Derrape', 60, dt); busy = true; }
    if (m.landed > 0) {
      if (m.bad) { m.crash(1.6); this.safeT = 3; this.hurt(16); this.feel(-8); sfx('crash'); this.shake = 0.4; return; }
      if (m.vueltas) T.hit('Vuelta completa', 150 * m.vueltas, m.vueltas > 1 ? `Vuelta x${m.vueltas}` : undefined); if (m.mortales) { T.hit('Mortal', 190 * m.mortales, m.mortales > 1 ? 'Doble mortal' : undefined); this.shake = 0.12; } if (m.landed > 0.5) this.sinceLand = 0; if (m.landed > 1.02) { T.hit('Salto', 45 * m.landed); this.hurt(2.5); sfx('thud'); this.shake = 0.12; if (Math.random() < 0.4) this.cheer(); } this.hopped = false;
    }
    for (const c of this.cars) {
      c.close -= dt; const dx = c.x - m.pos.x, dz = c.z - m.pos.z; if (Math.abs(dx) > 7 || Math.abs(dz) > 7) continue; const f = dx * Math.sin(m.h) + dz * Math.cos(m.h), l = Math.abs(dx * Math.cos(m.h) - dz * Math.sin(m.h)), over = m.pos.y > c.k.H * 0.75;
      if (over && Math.abs(f) < c.k.L / 2 && l < c.k.W / 2 && !this.hopped) { this.hopped = true; T.hit('Por encima', c.k.type === 'bus' ? 260 : 150, c.k.type === 'bus' ? '¡Saltaste un bus!' : undefined); }
      else if (c.close < 0 && v > 8.5 && !m.air && Math.abs(f) < 1 && l < c.k.W / 2 + 1.05 && Math.abs(Math.sin(c.h - m.h)) < 0.5 && Math.abs(v - c.v * Math.cos(c.h - m.h)) > 3) { c.close = 6; T.hit('¡Pegadito!', 30); }
    }
    let n = T.update(dt, busy); if (n > 0 && (this.free || this.race)) { this.hud.float(rank(n) || (this.race ? '¡Turbo!' : `Combo de ${soles(n)}, de práctica`)); this.turbo(Math.max(m.boost, Math.min(4, 1 + n * (this.race ? 0.6 : 0.35)))); sfx('jump'); if (n >= 3) this.cheer(); n = 0; } if (n > 0) { const r = rank(n); this.pay(n, r || 'en piruetas'); this.day.tricks += n; this.reto('combo', n, true); this.feel(3); if (n >= 1) { m.boost = Math.max(m.boost, Math.min(4, 1 + n * 0.35)); sfx('jump'); } if (n >= 3) { sfx('achievement'); this.cheer(); } if (n > this.save.combo) { this.save.combo = n; store(this.save); } }
    this.hud.setCombo(T.on ? { name: T.name, pts: Math.round(T.pts), mult: T.mult, left: T.left, worth: T.worth } : null, m.wheelie > 0.05 && !m.air ? m.wheelie / WHEELIE.crash : null);
    if (!this.save.tips.includes('truco') && this.save.orders > 0 && v > 8 && this.order) this.tip('truco', TOUCH ? 'Toca Truco para brincar y mantenlo para el caballito. Variar piruetas multiplica la plata: están todas en Pausa.' : 'Toca Espacio para brincar y mantenlo para el caballito. Variar piruetas multiplica la plata: están todas en Pausa.', 7);
  }
  private flying = false; private roofs = 0;
  private cheer() { const c = this.peds.list.find((q) => q.c.root.visible && Math.hypot(q.c.root.position.x - this.moto.pos.x, q.c.root.position.z - this.moto.pos.z) < 22); if (!c) return; const t = pick(CROWD); this.hud.say(t, this.head(c.c), 2.2); voice(t, 1.2); }

  private ride(dt: number) {
    const m = this.moto, P = this.pads, trick = this.keys.has('Space') || !!P?.trick, gas0 = P?.gas || this.axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']) || (trick ? 0.7 : 0), steer = P?.steer || this.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']); const S = MOTOS[this.save.moto].stats;
    // Toque corto de Truco = brinco; frenar con el timón a fondo = derrape, que al soltar da turbo
    if (trick) this.pressT += dt; else { if (this.pressT > 0 && this.pressT < 0.2 && !m.air && m.speed > 3.5 && m.fall <= 0 && gas0 >= 0) { m.jump(5.6); sfx('jump'); this.tricks.hit('Brinco', 15); } this.pressT = 0; }
    this.auto = !trick && !m.air && gas0 < 0 && Math.abs(steer) > 0.75 && m.speed > (this.auto ? 4.5 : 9); const gas = gas0;
    if (this.drifting && m.slip > 1.8 && m.speed > 5) this.driftT += dt; else if (!this.drifting) { if (this.driftT > 0.35 && m.speed > 4 && gas0 >= 0) { m.boost = Math.max(m.boost, Math.min(1.6, 0.6 + this.driftT * 0.7)); sfx('jump'); } this.driftT = 0; }
    m.stats = S; const R = this.race; this.gasT = gas0 > 0 ? this.gasT + dt : 0;
    if (R && R.t < 0) { m.vel.set(0, 0); m.update(dt, { gas: 0, steer: 0, drift: false }, [], groundY); engineSound(true, gas0 > 0 ? 9 : 1, Math.max(0, gas0), MOTOS[this.save.moto].shape === 0); this.hud.setSpeed(0); return; }
    if (R && this.save.assist && m.speed > 4 && !m.air) { const q = angle(costaH(R.s + 4) - m.h); if (Math.abs(q) < 1.4) m.h += q * (1 - Math.exp(-dt * (steer ? 0.9 : 5))); }
    if (this.save.assist && !steer && m.speed > 4 && onRoad(m.pos.x, m.pos.z) && Math.hypot(m.pos.x - OVALO.x, m.pos.z - OVALO.z) > OVALO.out) { const q = Math.round(m.h / (Math.PI / 2)) * (Math.PI / 2) - m.h; if (Math.abs(q) < 0.45) m.h += q * (1 - Math.exp(-dt * 4.5)); }
    m.update(dt, { gas, steer, drift: this.drifting, trick, assist: this.save.assist }, this.near, groundY); if (m.superman > 0.3 && m.fall <= 0) { m.rider.hand = 'super'; this.eatT = 0; } else if (m.rider.hand === 'super') m.rider.hand = 'bar'; let hit = m.impact, car = false;
    if (m.fall <= 0 && this.safeT < 0) for (const t of this.cars) { if (Math.hypot(t.x - m.pos.x, t.z - m.pos.z) > 7 || m.pos.y > t.k.H * 0.75) continue; const rad = t.k.W / 2 + 0.38, e = Math.max(0, t.k.L / 2 - t.k.W / 2), N = Math.max(1, Math.ceil(e / 0.8)); const tx = Math.sin(t.h) * t.v, tz = Math.cos(t.h) * t.v; for (const a of [0.55, -0.45]) for (let i = -N; i <= N; i++) { const b = (e * i) / N; const dx = m.pos.x + Math.sin(m.h) * a - t.x - Math.sin(t.h) * b, dz = m.pos.z + Math.cos(m.h) * a - t.z - Math.cos(t.h) * b, d = Math.hypot(dx, dz) || 0.01; if (d < rad) { m.bounce(dx / d, dz / d, rad - d, a, tx, tz); if (m.impact > hit) { hit = m.impact; car = true; } t.v *= 0.2; } } }
    if (hit > 1.6 && this.hurtT < 0) {
      this.hurtT = 0.6; sfx(hit > 4 ? 'crash' : 'thud'); this.shake = Math.min(0.5, hit * 0.045); this.hurt(hit * 1.7);
      if (hit > (car ? 8 : 10)) { m.crash(car ? 3.2 : 0.9); this.safeT = 3.4; this.hurt(12); this.feel(-13); m.rider.hand = 'bar'; const t = pick(['¡Mi rodilla! ¡Digo, el pedido!', '¡Ay, mamá!', '¡Estoy bien! La papa no.']); this.hud.say(t, () => m.rider.root.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.4, 0)), 2.4, 'me'); voice(t, 1.2, true); }
      else this.feel(-3);
    }
    if (this.knock.hit(m.pos.x, m.pos.z, m.h, m.vel.x, m.vel.y)) { sfx('thud'); this.hurt(3); }
    // Rompemuelles y huecos
    this.bumpT -= dt; if (!m.air && m.pos.y < 0.1 && this.bumpT < 0) {
      const v = Math.abs(m.speed); let id = -1, hole = false; BUMPS.forEach((b, i) => { const l = b.ns ? m.pos.z - b.z : m.pos.x - b.x, w = b.ns ? m.pos.x - b.x : m.pos.z - b.z; if (Math.abs(l) < 0.7 && Math.abs(w) < 5.8) id = i; }); if (id < 0) HOLES.forEach(([x, z, r], i) => { if (Math.hypot(x - m.pos.x, z - m.pos.z) < r + 0.12) { id = 100 + i; hole = true; } });
      if (id >= 0 && id !== this.bumpId) { this.bumpT = 0.25; if (v > (hole ? 4 : 5.5)) { if (trick) this.pressT = 1; m.jump(Math.min(5.5, v * (hole ? 0.12 : 0.3))); sfx(hole ? 'thud' : 'boing'); this.hurt((v - 4) * (hole ? 1.3 : 0.9)); if (hole) { this.shake = 0.12; this.feel(-2); m.vel.multiplyScalar(0.86); } } else m.jump(0.8); } this.bumpId = id;
    }
    engineSound(true, m.speed, Math.max(0, gas), MOTOS[this.save.moto].shape === 0); this.hud.setSpeed(Math.abs(m.speed) * 3.6);
  }
  /** Paciencia y comentarios sueltos. */
  private body(dt: number) {
    this.feel(dt * 0.35);
    if (this.order?.got && this.order.t > 7 && !this.order.bites) this.tip('mordida', `¿Apurado? ${TOUCH ? 'Toca Comer' : 'Con C'} le das una mordida al pedido y la moto sale con turbo. Si el cliente se da cuenta, te cuesta.`, 6.5);
    this.hungryT -= dt; if (this.hungryT < 0) { this.hungryT = 40; if (!this.hud.moving && this.order?.got && !this.order.bites) this.hud.say(pick(HUNGRY), this.mine, 2.6, 'me'); }
    this.combiT -= dt; if (this.combiT < 0) { this.combiT = 2; if (TOUCH && this.hud.moving) return; const c = this.traffic.cars.find((t) => (t.k.type === 'combi' || t.k.type === 'bus') && t.v < 0.6 && Math.hypot(t.x - this.moto.pos.x, t.z - this.moto.pos.z) < 24); if (c) { this.combiT = 9; const t = pick(COMBI); this.hud.say(t, () => new THREE.Vector3(c.x, c.k.H + 0.7, c.z), 2.4); voice(t, 1.3); } }
  }
  /** Humo, fuego, chispas y polvo que salen de la moto. */
  private exhaust(dt: number) {
    const m = this.moto, F = this.fx, sn = Math.sin(m.h), cs = Math.cos(m.h), v = m.speed, at = (f: number, l: number): [number, number] => [m.pos.x + sn * f + cs * l, m.pos.z + cs * f - sn * l], run = this.state === 'ride' || this.state === 'title';
    this.puffT -= dt; const tick = this.puffT < 0; if (tick) this.puffT = TOUCH ? 0.05 : 0.03;
    if (tick && run && !m.fall) {
      const [ex, ez] = at(-0.9, 0.18), y = m.pos.y + 0.37;
      if (m.boost > 0.05) { F.flame(ex, y, ez, m.vel.x * 0.72 - sn * 2, m.vel.y * 0.72 - cs * 2, 1 + Math.min(0.5, m.boost * 0.15)); for (const l of [-0.2, 0.2]) { const [x, z] = at(-0.95, l); F.streak(x, m.pos.y + 0.72, z, m.vel.x * 0.25, m.vel.y * 0.25, '#ff2a4d', 0.55); } if (Math.random() < 0.4) F.sparks(ex, y, ez, 1, m.vel.x * 0.4, m.vel.y * 0.4, '#ffc04a', 1.2); }
      else if (MOTOS[this.save.moto].shape === 0 ? Math.random() < 0.42 : this.gasT > 0 && this.gasT < 0.5 && Math.random() < 0.3) F.smoke(ex, y, ez, { color: MOTOS[this.save.moto].shape === 0 ? '#5a5660' : '#b9bcc4', size: MOTOS[this.save.moto].shape === 0 ? 0.34 : 0.22, al: 0.3, vx: m.vel.x * 0.35 - sn * 0.8, vz: m.vel.y * 0.35 - cs * 0.8, up: 0.5, life: 0.9 });
      // Raspa la cola en el caballito muy parado, y la llanta al frenar en la de adelante
      if (!m.air && m.wheelie > 0.78 && v > 4) { const [x, z] = at(-0.92, 0); F.sparks(x, m.pos.y + 0.06, z, 3, m.vel.x * 0.5, m.vel.y * 0.5); }
      if (!m.air && m.stoppie > 0.35) { const [x, z] = at(0.7, 0); F.smoke(x, m.pos.y + 0.1, z, { size: 0.5, al: 0.3 }); }
      if (!m.air && Math.abs(v) > 6 && !onRoad(m.pos.x, m.pos.z) && !enCosta(m.pos.x) && Math.random() < 0.35) { const [x, z] = at(-0.7, 0); F.smoke(x, m.pos.y + 0.08, z, { color: '#cdb892', size: 0.45, al: 0.22, up: 0.4 }); }
    }
    if (m.boost > this.wasBoost + 0.3) { const [x, z] = at(-0.9, 0.1); F.sparks(x, m.pos.y + 0.4, z, 14, m.vel.x * 0.3, m.vel.y * 0.3, '#ffd23f', 2.6); } this.wasBoost = m.boost;
    if (m.landed > 0.45) F.burst(m.pos.x, m.pos.y + 0.08, m.pos.z, Math.min(12, 5 + Math.round(m.landed * 4)));
    if (m.fall > 0 && this.fell <= 0) { F.burst(m.pos.x, m.pos.y + 0.2, m.pos.z, 10, '#d9d2c6'); F.sparks(m.pos.x, m.pos.y + 0.3, m.pos.z, 22, m.vel.x * 0.4, m.vel.y * 0.4, '#ffb347', 4); } else if (m.impact > 3) F.sparks(m.pos.x + sn * 0.6, m.pos.y + 0.5, m.pos.z + cs * 0.6, Math.min(16, Math.round(m.impact * 2)), 0, 0, '#ffc766', 3); this.fell = m.fall;
    F.update(dt, 1 - this.sky.night * 0.72);
  }
  /** Sombra de contacto y faros de todos los vehículos cercanos. */
  private lights() {
    const G = this.floor, m = this.moto, y = groundY(m.pos.x, m.pos.z), up = Math.max(0, m.pos.y - y), n = this.sky.night; G.begin(n);
    if (up < 1.6) G.put(m.pos.x, y, m.pos.z, m.h, 0.95 * (1 - up * 0.4), 2.5 * (1 - up * 0.4), m.fall <= 0 && !m.over, 0);
    for (const c of this.cars) if (Math.hypot(c.x - m.pos.x, c.z - m.pos.z) < 90) G.put(c.x, this.race ? groundY(c.x, c.z) : -0.12, c.z, c.h, c.k.W * 1.35, c.k.L * 1.18, true);
    if (!this.race) { for (const u of this.police.units) if (u.mesh.visible) G.put(u.x, groundY(u.x, u.z), u.z, u.h, 2.4, 5.2, u.mode === 'chase'); for (const q of this.peds.list) if (q.c.root.visible) { const p = q.c.root.position; G.put(p.x, p.y, p.z, 0, 0.8, 0.8, false); } }
    G.end(); if (this.headlight) this.headlight.intensity = Math.max(0, (n - 0.3) / 0.7) * 16;
  }

  private camera(dt: number) {
    const cam = this.cam, m = this.moto, tall = cam.aspect < 0.8; let fov = tall ? 72 : 60;
    if (this.state === 'title') { const a = 0.9 + Math.sin(this.clock * 0.16) * 0.55, d = tall ? 5.4 : 3.9; cam.position.set(m.pos.x + Math.sin(m.h + a) * d, 1.0, m.pos.z + Math.cos(m.h + a) * d); const r = new THREE.Vector3().subVectors(m.pos, cam.position).setY(0).normalize(), k = tall ? 0 : 1.75; this.look.set(m.pos.x + r.z * k, tall ? 0.1 : 0.95, m.pos.z - r.x * k); cam.lookAt(this.look); }
    else if (this.state === 'talk' && this.camAt) { cam.position.lerp(this.camAt, 1 - Math.exp(-dt * 5)); this.look.lerp(this.camLook!, 1 - Math.exp(-dt * 6)); cam.lookAt(this.look); fov = tall ? 66 : 52; }
    else {
      const v = Math.abs(m.speed), back = m.speed < -1 ? 0 : 1; if (m.fall <= 0) this.yaw += angle(m.h - this.yaw) * (1 - Math.exp(-dt * (5.2 + v * 0.14))) * back;
      const T = new THREE.Vector3(m.pos.x, m.pos.y + 1.45, m.pos.z), pt = tall ? 0.34 : 0.25, cy = (this.peek = damp(this.peek, m.steer * 0.13, 5, dt)) + this.yaw, d = new THREE.Vector3(-Math.sin(cy) * Math.cos(pt), Math.sin(pt), -Math.cos(cy) * Math.cos(pt)), want = 4.5 + v * 0.06 + (tall ? 1.2 : 0); let free = want; for (const b of this.near) if (b.cam) free = Math.min(free, ray(T, d, b, want)); const lim = Math.max(1.2, free - 0.2);
      this.dist = damp(this.dist, lim, lim < this.dist ? 26 : 4, dt); this.shake = damp(this.shake, 0, 6, dt); cam.position.copy(T).addScaledVector(d, this.dist); if (this.shake > 0.01) cam.position.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.shake)); this.look.copy(T).addScaledVector(d, -3); this.look.y += 0.35; cam.lookAt(this.look); fov += v * 0.9 + (m.boost > 0 ? 9 : 0);
    }
    this.fov = damp(this.fov, fov, 4, dt); if (Math.abs(cam.fov - this.fov) > 0.05) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }

  goal(): { a: string; b: string; x: number; z: number; k: number | null } | null {
    if (this.free) { const q = this.dest; return q ? { a: 'Vamos a pasear', b: q.name, x: q.x, z: q.z, k: null } : null; } const o = this.order; if (!o) return null; if (!o.got) return { a: 'Recoge el pedido', b: `${o.rest.name}, ${district(o.rest.x, o.rest.z)}`, x: o.rest.x, z: o.rest.z, k: null };
    return { a: `Entrega en ${district(o.drop.x, o.drop.z)}`, b: `A ${o.client.name}, ${o.drop.name}`, x: o.drop.x, z: o.drop.z, k: null };
  }
  private interface(dt: number) {
    const on = this.state === 'ride', g = on ? this.goal() : null, m = this.moto, p = m.pos, s = this.save; this.marker.visible = !!g; this.arrows.visible = !!g; if (!on) return; const o = this.order;
    if (this.race) { this.raceHud(dt); return; } this.hud.setRace(null);
    this.hud.setGoal(g?.a ?? (this.free ? 'Manejo libre' : ''), g?.b ?? (this.free ? 'Anda por donde quieras' : ''), g?.k ?? null); this.hud.setMoney(s.cash, s.stars, s.day, this.free ? this.freeHour : this.hour, dt); this.hud.setClock(o ? { left: Math.max(0, (o.got ? o.limit : o.wait) - o.t), stars: o.got ? starsAt(o.t / o.limit) : 5, got: o.got, far: Math.round(pathLen(this.path) / 10) * 10 } : null, this.lost, LIVES); this.hud.setMeters({ turbo: m.boost > 0.05 ? Math.min(100, (m.boost / Math.max(this.boostMax, 1)) * 100) : null, paciencia: !this.free && this.patience < 25 ? this.patience : null, pedido: o?.got && o.state < 60 ? o.state : null, sospecha: this.suspicion > 45 ? this.suspicion : null });
    if (this.pads) { const w = o?.got ? this.watcher() : null; this.pads.eat.classList.toggle('ok', !!o?.got && !w); this.pads.eat.classList.toggle('seen', !!w); this.pads.eat.textContent = w ? 'Te ven' : 'Comer'; this.pads.eat.hidden = !o?.got; }
    // Arepa: comer sin pecar
    this.action = null; let t: string | null = null; if (Math.hypot(p.x - KIOSK.x, p.z - KIOSK.z) < 5.5 && Math.abs(m.speed) < 5 && m.boost < 5 && s.cash >= AREPA) { t = `Arepa con turbo largo, S/ ${AREPA}`; this.action = () => { this.pay(-AREPA); this.turbo(AREPA_TURBO); this.reto('arepa'); this.feel(15); sfx('eat'); this.hud.toast('Reina pepiada. ¡Turbo del bueno!', 2.5); }; } if (!t && !this.offerEl && !o && !this.police.chaser && Math.hypot(p.x - PIQUES.x, p.z - PIQUES.z) < 7 && Math.abs(m.speed) < 7 && this.hour < SHIFT.to) { t = 'Bajar a los piques'; this.action = () => { this.pause(true); this.appPiques(() => this.phone()); }; } if (!t && !this.offerEl && !this.dest && this.free && !this.hud.moving) { t = 'Sacar el celular'; this.action = () => this.pause(true); } else if (!t && !this.offerEl && !this.free && !this.order && this.offerT > 5 && this.hour < SHIFT.to) { t = 'Buscar pedido'; this.action = () => this.offer(); } this.hud.setPrompt(t);
    this.pathT -= dt; if (this.pathT < 0) { this.pathT = 0.25; this.path = g ? [...route(p.x, p.z, g.x, g.z), [g.x, g.z]] : []; if (g && Math.hypot(g.x - p.x, g.z - p.z) < 12 && !inCerro(p.x, p.z)) this.path = [[p.x, p.z], [g.x, g.z]]; }
    if (g) {
      const y = groundY(g.x, g.z); this.marker.position.set(g.x, y, g.z); const gem = this.marker.children[0]; gem.position.y = 3.6 + Math.sin(this.clock * 3.2) * 0.2; gem.rotation.y = this.clock * 2; let n = 0, off = 5 + ((this.clock * 5) % 7); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
      for (let i = 1; i < this.path.length && n < 24; i++) { const [ax, az] = this.path[i - 1], [bx, bz] = this.path[i], L = Math.hypot(bx - ax, bz - az) || 0.01, dx = (bx - ax) / L, dz = (bz - az) / L, lane = i < this.path.length - 1 ? Math.min(laneAt(ax, az), laneAt(bx, bz)) : 0; while (off < L && n < 24) { const x = ax + dx * off - dz * lane, z = az + dz * off + dx * lane; this.arrows.setMatrixAt(n++, M.compose(new THREE.Vector3(x, groundY(x, z) + 0.06, z), Q.setFromAxisAngle(U, Math.atan2(dx, dz)), one)); off += 7; } off -= L; } this.arrows.count = n; this.arrows.instanceMatrix.needsUpdate = true;
    }
    this.mapT -= dt; if (this.mapT < 0) {
      this.mapT = TOUCH ? 0.1 : 0.05; const ic: Parameters<Hud['drawMap']>[5] = [{ x: KIOSK.x, z: KIOSK.z, c: '#ffd23f', t: 'A', near: true }, { x: PIQUES.x, z: PIQUES.z, c: '#ff5fa8', t: 'P', near: true }]; if (this.free) for (const q of PLACES) ic.push({ x: q.x, z: q.z, c: this.visited.has(q.id) ? '#8b7aa3' : '#ff8fc7', t: '★', near: q !== this.dest && this.visited.has(q.id) }); if (g) ic.push({ x: g.x, z: g.z, c: '#d6ff3f', t: this.free ? '★' : o!.got ? 'E' : 'R' }); for (const q of this.offers) ic.push({ x: q.rest.x, z: q.rest.z, c: '#ffffff', t: String(this.offers.indexOf(q) + 1) });
      for (const u of this.police.units) if (u.mode === 'chase' || (u.mode === 'idle' && Math.hypot(u.x - p.x, u.z - p.z) < 75)) ic.push({ x: u.x, z: u.z, c: '#5b8cff', t: '!', near: true }); this.hud.drawMap(p.x, p.z, this.yaw, this.path, this.traffic.cars.map((c) => ({ x: c.x, z: c.z, c: c.k.type === 'combi' || c.k.type === 'bus' ? '#ff8a3c' : '#ffffff' })), ic);
    }
  }

  private raceHud(dt: number) {
    const R = this.race!, m = this.moto, p = m.pos; this.hud.setGoal(`Pique: ${R.g.name}`, R.bet ? `Hay ${soles(R.bet * 4)} para el primero` : 'Por honor', Math.max(0, Math.min(1, R.s / COSTA.len))); this.hud.setRace(R.place, R.rivals.length + 1); this.hud.setClock(null, 0, LIVES); this.hud.setPrompt(null); this.action = null; if (this.pads) this.pads.eat.classList.remove('ok', 'seen');
    this.hud.setMoney(this.save.cash, this.save.stars, this.save.day, 17.35, dt); this.hud.setMeters({ turbo: m.boost > 0.05 ? Math.min(100, (m.boost / Math.max(this.boostMax, 1)) * 100) : null, paciencia: null, pedido: null, sospecha: null }); this.hud.setChase(R.cop!.on && !R.done && R.heat > 0.05 ? 'Batida' : null, `a ${Math.max(0, Math.round(R.s - R.cop!.s))} m`);
    this.mapT -= dt; if (this.mapT < 0) { this.mapT = TOUCH ? 0.1 : 0.05; const line: [number, number][] = []; for (let s = Math.max(-26, R.s - 60); s < Math.min(COSTA.len + 60, R.s + 110); s += 8) line.push(costaP(s, 0)); const end = costaP(COSTA.len, 0); this.hud.drawMap(p.x, p.z, this.yaw, [], [...R.cars.map((c, i) => ({ x: c.x, z: c.z, c: i < R.rivals.length ? '#ff5fa8' : '#b9aec6' })), ...(R.cop!.on ? [{ x: R.cop!.mesh.position.x, z: R.cop!.mesh.position.z, c: '#5b8cff' }] : [])], [{ x: end[0], z: end[1], c: '#d6ff3f', t: 'M' }], line); }
  }

  private odd = false;
  /** En celular las sombras se recalculan un cuadro sí y uno no: es la mitad del trabajo de dibujar. */
  render() { if (TOUCH) { this.odd = !this.odd; if (this.odd) this.renderer.shadowMap.needsUpdate = true; } this.post.render(); }
  /** Baja o sube la resolución según lo que aguante el equipo. */
  measure(ms: number) {
    if (this.save.quality !== 'auto' || ms > 400) return; this.frames.push(ms); if (this.frames.length < 50) return; const a = [...this.frames].sort((x, y) => x - y)[25]; this.frames = []; if (a > 24 && this.post.tier && (this.post.tier === 2 || this.res < 0.8)) { this.post.tier = (this.post.tier - 1) as Tier; return; } const next = a > 24 ? Math.max(0.5, this.res * 0.84) : a < 14 && this.res < 1 ? Math.min(1, this.res * 1.08) : this.res; if (Math.abs(next - this.res) > 0.01) { this.res = next; this.resize(); }
    if (a > 30 && this.res <= 0.5 && this.renderer.shadowMap.enabled) { this.sky.sun.castShadow = false; }
  }
}

/** Distancia del rayo a la caja, o max si no la toca. */
function ray(o: THREE.Vector3, d: THREE.Vector3, b: Box, max: number) {
  let t0 = 0, t1 = max;
  for (const [p, v, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) { if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) return max; continue; } let a = (lo - p) / v, c = (hi - p) / v; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return max; }
  return t0 > 0 ? t0 : max;
}
