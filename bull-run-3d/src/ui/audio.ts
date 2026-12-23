// Sonido y música hechos con código (Web Audio): no hay archivos que descargar.
// El navegador solo deja sonar después del primer toque, por eso unlock().

type Sfx = 'msg' | 'click' | 'coin' | 'success' | 'error' | 'good' | 'bad' | 'eat' | 'sip' | 'door' | 'achievement' | 'cash' | 'bell' | 'crowd' | 'step' | 'crash' | 'honk' | 'thud' | 'yell' | 'engine' | 'jump';

let ctx: AudioContext | null = null;
let sfxGain: GainNode;
let musicGain: GainNode;
let musicOn = true;
let sfxOn = true;
let musicTimer: number | null = null;
let nextBarTime = 0;
let bar = 0;
let mode: 'title' | 'game' = 'game';
let musicLevel = 0.16;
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
  musicLevel = 0.16 * (music / 70);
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

let stepsOn = true;
export function setSteps(on: boolean) { stepsOn = on; }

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
    case 'step': if (stepsOn) { tone(105 + Math.random() * 25, t, 0.07, 'sine', 0.045, o, 55); } break;
    case 'jump': tone(300, t, 0.12, 'sine', 0.12, o, 480); break;
    case 'crash': noise(t, 0.3, 0.6, o, 250); tone(110, t, 0.22, 'square', 0.2, o, 50); noise(t + 0.08, 0.35, 0.2, o, 3500); break;
    case 'thud': noise(t, 0.12, 0.35, o, 300); tone(180, t, 0.12, 'triangle', 0.3, o, 80); break;
    case 'honk': tone(392, t, 0.32, 'square', 0.09, o); tone(494, t, 0.32, 'square', 0.09, o); break;
    case 'yell': tone(520, t, 0.22, 'triangle', 0.16, o, 900); break;
    case 'engine': noise(t, 0.5, 0.2, o, 150); tone(60, t, 0.7, 'sawtooth', 0.2, o, 95); break;
    case 'crowd': for (let i = 0; i < 10; i++) noise(t + i * 0.09, 0.25, 0.12, o, 500 + (i % 3) * 400); tone(220, t, 0.6, 'sawtooth', 0.03, o, 330); break;
  }
}

// ---------- Música: un loop tranquilo tipo lo-fi que va variando ----------

const BPM = 78;
const BEAT = 60 / BPM;
// Do mayor: Cmaj7, Am7, Fmaj7, G7 (en Hz, octava media).
const CHORDS = [
  [261.6, 329.6, 392.0, 493.9],
  [220.0, 261.6, 329.6, 392.0],
  [174.6, 220.0, 261.6, 329.6],
  [196.0, 246.9, 293.7, 349.2],
];

function scheduleBar(time: number) {
  const c = ctx!;
  const ch = CHORDS[bar % CHORDS.length];
  const out = musicGain;
  // Colchón de acordes suave.
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  lp.connect(out);
  for (const f of ch) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 8;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.09, time + 0.4);
    g.gain.linearRampToValueAtTime(0.0001, time + BEAT * 4);
    o.connect(g);
    g.connect(lp);
    o.start(time);
    o.stop(time + BEAT * 4 + 0.1);
  }
  // Bajo.
  tone(ch[0] / 2, time, BEAT * 1.6, 'sine', 0.35, out);
  tone(ch[0] / 2, time + BEAT * 2, BEAT * 1.6, 'sine', 0.3, out);
  // Melodía: notas del acorde al azar en corcheas, con silencios.
  for (let i = 0; i < 8; i++) {
    if (Math.random() < 0.45) continue;
    const f = ch[Math.floor(Math.random() * ch.length)] * 2;
    tone(f, time + i * (BEAT / 2), BEAT * 0.45, 'sine', 0.08, out);
  }
  // Ritmo suave: platillo en contratiempo.
  for (let i = 0; i < 4; i++) noise(time + i * BEAT + BEAT / 2, 0.05, 0.05, out, 6000);
  bar++;
}

// ---------- Música del inicio: más épica (La menor, batería y arpegio) ----------

const EB = 60 / 112;
const EPIC = [
  [220.0, 261.6, 329.6],
  [174.6, 220.0, 261.6],
  [261.6, 329.6, 392.0],
  [196.0, 246.9, 293.7],
];

function kick(time: number, out: AudioNode) {
  tone(150, time, 0.28, 'sine', 0.6, out, 45);
}

function scheduleEpic(time: number): number {
  const c = ctx!;
  const ch = EPIC[bar % EPIC.length];
  const out = musicGain;
  // Colchón de acordes brillante
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1300;
  lp.connect(out);
  for (const f of ch) {
    for (const det of [-6, 6]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.035, time + 0.3);
      g.gain.linearRampToValueAtTime(0.0001, time + EB * 4);
      o.connect(g);
      g.connect(lp);
      o.start(time);
      o.stop(time + EB * 4 + 0.1);
    }
  }
  // Bajo en corcheas
  for (let i = 0; i < 8; i++) tone(ch[0] / 2, time + i * (EB / 2), EB * 0.4, 'triangle', i % 2 ? 0.2 : 0.3, out);
  // Arpegio que sube
  const arp = [ch[0], ch[1], ch[2], ch[1] * 2, ch[2], ch[1], ch[0] * 2, ch[2]];
  if (bar >= 2) for (let i = 0; i < 8; i++) tone(arp[i] * 2, time + i * (EB / 2), EB * 0.35, 'square', 0.03, out);
  // Batería
  kick(time, out);
  kick(time + EB * 2, out);
  if (bar % 2) kick(time + EB * 2.5, out);
  noise(time + EB, 0.18, 0.16, out, 1500);
  noise(time + EB * 3, 0.18, 0.16, out, 1500);
  for (let i = 0; i < 8; i++) noise(time + i * (EB / 2), 0.04, 0.035, out, 7000);
  if (bar % 4 === 0) noise(time, 1.2, 0.08, out, 4000);
  bar++;
  return EB * 4;
}

/** Cambia entre la música del inicio y la del juego. */
export function setMusicMode(m: 'title' | 'game') {
  if (m === mode) return;
  mode = m;
  bar = 0;
  if (ctx && musicTimer != null) {
    // Fundido de lo que estaba sonando y la otra canción arranca en un canal nuevo.
    const old = musicGain;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    setTimeout(() => old.disconnect(), 2000);
    musicGain = ctx.createGain();
    musicGain.gain.value = musicLevel;
    musicGain.connect(ctx.destination);
    nextBarTime = ctx.currentTime + 0.3;
  }
}

function startMusic() {
  const c = ensure();
  if (!c || musicTimer != null) return;
  nextBarTime = c.currentTime + 0.2;
  musicGain.gain.setValueAtTime(musicLevel, c.currentTime);
  musicTimer = window.setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    while (nextBarTime < ctx.currentTime + 1) {
      if (mode === 'title') nextBarTime += scheduleEpic(nextBarTime);
      else {
        scheduleBar(nextBarTime);
        nextBarTime += BEAT * 4;
      }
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

// ---------- Motor del auto y sonido del mar ----------
let motor: { o: OscillatorNode; o2: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null;
let sea: GainNode | null = null;

/** speed en m/s; on = el jugador va manejando. */
export function engineSound(on: boolean, speed: number, gas: number) {
  if (!ctx || ctx.state !== 'running') return;
  if (!motor) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(sfxGain); o.start(); o2.start();
    motor = { o, o2, f, g };
  }
  const v = Math.abs(speed), gear = Math.min(3, Math.floor(v / 5.2)), rpm = 48 + ((v - gear * 5.2) / 5.2) * 46 + gear * 9, t = ctx.currentTime;
  motor.o.frequency.setTargetAtTime(rpm, t, 0.06); motor.o2.frequency.setTargetAtTime(rpm / 2, t, 0.06);
  motor.f.frequency.setTargetAtTime(230 + rpm * 3 + gas * 260, t, 0.08);
  motor.g.gain.setTargetAtTime(on && sfxOn ? 0.09 + gas * 0.07 : 0, t, 0.1);
}

/** k de 0 a 1: qué tan cerca está el mar. */
export function seaSound(k: number) {
  if (!ctx || ctx.state !== 'running') return;
  if (!sea) {
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.sin((i / len) * Math.PI * 2));
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = buf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 650;
    sea = ctx.createGain(); sea.gain.value = 0; s.connect(f); f.connect(sea); sea.connect(sfxGain); s.start();
  }
  sea.gain.setTargetAtTime(sfxOn ? k * 0.3 : 0, ctx.currentTime, 0.4);
}
