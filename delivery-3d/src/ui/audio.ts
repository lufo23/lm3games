// Sonido y música hechos con código (Web Audio): no hay archivos que descargar.
// El navegador solo deja sonar después del primer toque, por eso unlock().

type Sfx = 'msg' | 'click' | 'coin' | 'success' | 'error' | 'good' | 'bad' | 'eat' | 'sip' | 'door' | 'achievement' | 'cash' | 'bell' | 'crowd' | 'whistle' | 'boing' | 'tick' | 'crash' | 'honk' | 'thud' | 'yell' | 'engine' | 'jump';

let ctx: AudioContext | null = null;
let sfxGain: GainNode;
let musicGain: GainNode;
let musicOn = true;
let sfxOn = true;
let musicTimer: number | null = null;
let nextBarTime = 0;
let bar = 0;
let mode: 'title' | 'game' = 'game';
let musicLevel = 0.2;
let sfxLevel = 0.5;

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  sfxGain = ctx.createGain();
  sfxGain.gain.value = sfxLevel;
  sfxGain.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = musicLevel;
  musicGain.connect(ctx.destination);
  return ctx;
}

/** Llamar en el primer toque o clic del jugador. */
export function unlock() {
  const c = ensure();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  if (musicOn && musicTimer == null) startMusic();
}

/** Volumen de 0 a 100. */
export function setVolumes(music: number, sfx: number) {
  musicLevel = 0.2 * (music / 70);
  sfxLevel = 0.5 * (sfx / 80);
  if (!ctx) return;
  if (musicTimer != null) musicGain.gain.setTargetAtTime(musicLevel, ctx.currentTime, 0.05);
  sfxGain.gain.setTargetAtTime(sfxLevel, ctx.currentTime, 0.05);
}

export function setAudio(music: boolean, sfx: boolean) {
  sfxOn = sfx;
  if (music !== musicOn) {
    musicOn = music;
    if (!ctx) return;
    if (music) startMusic();
    else stopMusic();
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number, out: AudioNode, slideTo?: number) {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + Math.min(0.02, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g);
  g.connect(out);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function noise(start: number, dur: number, vol: number, out: AudioNode, hp = 2000) {
  const c = ctx!;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(start);
}

export function sfx(name: Sfx) {
  if (!sfxOn) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime + 0.01;
  const o = sfxGain;
  switch (name) {
    case 'msg': tone(1175, t, 0.09, 'sine', 0.25, o); tone(1568, t + 0.1, 0.14, 'sine', 0.25, o); break;
    case 'click': tone(660, t, 0.05, 'triangle', 0.15, o); break;
    case 'coin': tone(988, t, 0.08, 'square', 0.12, o); tone(1319, t + 0.07, 0.25, 'square', 0.12, o); break;
    case 'success': [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.08, 0.18, 'triangle', 0.2, o)); break;
    case 'achievement': [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.1, 0.3, 'square', 0.1, o)); break;
    case 'error': tone(220, t, 0.18, 'sawtooth', 0.12, o, 150); break;
    case 'good': tone(880, t, 0.1, 'triangle', 0.2, o); tone(1320, t + 0.06, 0.14, 'triangle', 0.18, o); break;
    case 'bad': tone(300, t, 0.2, 'square', 0.1, o, 180); break;
    case 'eat': for (let i = 0; i < 3; i++) noise(t + i * 0.12, 0.07, 0.25, o, 1200); break;
    case 'sip': tone(400, t, 0.25, 'sine', 0.2, o, 900); break;
    case 'door': noise(t, 0.15, 0.3, o, 300); tone(140, t, 0.15, 'sine', 0.3, o); break;
    case 'cash': noise(t, 0.05, 0.3, o, 3000); noise(t + 0.06, 0.04, 0.25, o, 2500); tone(2093, t + 0.1, 0.5, 'sine', 0.18, o); tone(2637, t + 0.1, 0.45, 'sine', 0.12, o); break;
    case 'bell': [523, 1046, 1569, 2093].forEach((f, i) => tone(f, t, 2.2 - i * 0.4, 'sine', 0.22 / (i + 1), o)); tone(523, t + 0.6, 1.6, 'sine', 0.12, o); break;
    case 'whistle': for (let i = 0; i < 2; i++) { tone(2300, t + i * 0.2, i ? 0.42 : 0.14, 'square', 0.05, o, 2420); noise(t + i * 0.2, i ? 0.4 : 0.12, 0.05, o, 3000); } break;
    case 'boing': tone(170, t, 0.2, 'triangle', 0.22, o, 420); noise(t, 0.07, 0.2, o, 400); break;
    case 'tick': tone(1400, t, 0.04, 'square', 0.05, o); break;
    case 'jump': tone(300, t, 0.12, 'sine', 0.12, o, 480); break;
    case 'crash': noise(t, 0.3, 0.6, o, 250); tone(110, t, 0.22, 'square', 0.2, o, 50); noise(t + 0.08, 0.35, 0.2, o, 3500); break;
    case 'thud': noise(t, 0.12, 0.35, o, 300); tone(180, t, 0.12, 'triangle', 0.3, o, 80); break;
    case 'honk': tone(392, t, 0.32, 'square', 0.09, o); tone(494, t, 0.32, 'square', 0.09, o); break;
    case 'yell': tone(520, t, 0.22, 'triangle', 0.16, o, 900); break;
    case 'engine': noise(t, 0.5, 0.2, o, 150); tone(60, t, 0.7, 'sawtooth', 0.2, o, 95); break;
    case 'crowd': for (let i = 0; i < 10; i++) noise(t + i * 0.09, 0.25, 0.12, o, 500 + (i % 3) * 400); tone(220, t, 0.6, 'sawtooth', 0.03, o, 330); break;
  }
}

// ---------- Música: cumbia propia, alegre, con güiro, bajo y teclado ----------

const BEAT = 60 / 98;
// Cuatro compases en La menor: Am, Dm, E7, Am (y una vuelta por Do y Sol)
const CHORDS = [[220, 261.6, 329.6], [146.8, 220, 293.7], [164.8, 246.9, 415.3], [220, 261.6, 329.6], [130.8, 261.6, 392], [196, 246.9, 392], [164.8, 246.9, 415.3], [220, 261.6, 329.6]];
const TUNE = [[0, 659], [1, 587], [1.5, 523], [2, 440], [3, 523], [4, 587], [5, 698], [5.5, 659], [6, 587], [7, 440], [8, 494], [9, 659], [9.5, 831], [10, 659], [11, 494], [12, 523], [12.5, 494], [13, 440], [16, 784], [17, 659], [17.5, 784], [18, 1047], [19, 784], [20, 740], [20.5, 784], [21, 587], [22, 494], [24, 831], [25, 659], [25.5, 587], [26, 494], [27, 415], [28, 440]];

function scheduleBar(time: number) {
  const ch = CHORDS[bar % 8], out = musicGain;
  // Güiro: largo, corto, corto
  for (let i = 0; i < 4; i++) { noise(time + i * BEAT, 0.13, 0.1, out, 3800); noise(time + (i + 0.5) * BEAT, 0.05, 0.07, out, 5200); noise(time + (i + 0.75) * BEAT, 0.05, 0.05, out, 5200); }
  for (let i = 0; i < 4; i++) tone(120, time + i * BEAT, 0.16, 'sine', i % 2 ? 0.25 : 0.42, out, 48);
  // Bajo tumbao
  for (const [t, f, v] of [[0, ch[0] / 2, 0.4], [1, ch[1] / 2, 0.28], [1.5, ch[2] / 2, 0.28], [2, ch[0] / 2, 0.38], [3, ch[2] / 2, 0.26], [3.5, ch[1] / 2, 0.24]]) tone(f < 80 ? f * 2 : f, time + t * BEAT, BEAT * 0.55, 'triangle', v, out);
  // Teclado a contratiempo
  for (let i = 0; i < 4; i++) for (const f of ch) tone(f < 200 ? f * 2 : f, time + (i + 0.5) * BEAT, BEAT * 0.28, 'square', 0.028, out);
  // Melodía: entra desde la segunda vuelta y descansa en la cuarta
  const round = Math.floor(bar / 8) % 4, b = bar % 8; if (round !== 0 || mode === 'title') for (const [t, f] of TUNE) if (Math.floor(t / 4) === b) { tone(f, time + (t % 4) * BEAT, BEAT * 0.62, 'sawtooth', round === 3 ? 0.03 : 0.05, out); tone(f * 1.006, time + (t % 4) * BEAT, BEAT * 0.62, 'triangle', 0.07, out); }
  bar++;
}

/** En el inicio la melodía suena desde el primer compás. */
export function setMusicMode(m: 'title' | 'game') { mode = m; }

function startMusic() {
  const c = ensure();
  if (!c || musicTimer != null) return;
  nextBarTime = c.currentTime + 0.2;
  musicGain.gain.setValueAtTime(musicLevel, c.currentTime);
  musicTimer = window.setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    while (nextBarTime < ctx.currentTime + 1) {
      scheduleBar(nextBarTime);
      nextBarTime += BEAT * 4;
    }
  }, 250);
}

function stopMusic() {
  if (musicTimer != null) clearInterval(musicTimer);
  musicTimer = null;
  if (ctx) musicGain.gain.setValueAtTime(0, ctx.currentTime);
}

// Si la pestaña se oculta, silencio.
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) void ctx.suspend();
  else void ctx.resume();
});

// ---------- Motor de la moto, sirena y voces ----------
let motor: { o: OscillatorNode; o2: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null;
let siren: { o: OscillatorNode; g: GainNode } | null = null;

/** speed en m/s; old = moto vieja, suena más ronca y con tos. */
export function engineSound(on: boolean, speed: number, gas: number, old: boolean) {
  if (!ctx || ctx.state !== 'running') return;
  if (!motor) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(sfxGain); o.start(); o2.start();
    motor = { o, o2, f, g };
  }
  const v = Math.abs(speed), gear = Math.min(3, Math.floor(v / 5)), cough = old && Math.random() < 0.06 ? 0.75 : 1, rpm = (62 + ((v - gear * 5) / 5) * 62 + gear * 12 + gas * 8) * cough, t = ctx.currentTime;
  motor.o.frequency.setTargetAtTime(rpm, t, 0.05); motor.o2.frequency.setTargetAtTime(rpm * (old ? 0.51 : 0.5), t, 0.05);
  motor.f.frequency.setTargetAtTime(260 + rpm * 2.6 + gas * 240, t, 0.08);
  motor.g.gain.setTargetAtTime(on && sfxOn ? 0.06 + gas * 0.055 : 0, t, 0.1);
}

/** k de 0 a 1: qué tan cerca está el patrullero que te sigue. */
export function sirenSound(k: number) {
  if (!ctx || ctx.state !== 'running') return;
  if (!siren) {
    const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'square'; o.frequency.value = 720; l.frequency.value = 0.75; lg.gain.value = 230; l.connect(lg); lg.connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 1500; g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(sfxGain); o.start(); l.start(); siren = { o, g };
  }
  siren.g.gain.setTargetAtTime(sfxOn ? k * 0.07 : 0, ctx.currentTime, 0.12);
}

/** Voz de caricatura: sílabas sin palabras, para que cada quien suene distinto. */
export function voice(text: string, pitch = 1, angry = false) {
  if (!sfxOn || !ctx || ctx.state !== 'running') return;
  const n = Math.min(16, Math.ceil(text.length / 4)), t = ctx.currentTime + 0.02;
  for (let i = 0; i < n; i++) { const f = (190 + Math.random() * 90 + (angry ? 60 : 0)) * pitch; tone(f, t + i * 0.085, 0.075, angry ? 'sawtooth' : 'triangle', angry ? 0.09 : 0.16, sfxGain, f * (0.85 + Math.random() * 0.4)); }
}
