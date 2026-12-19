// Sonido y música hechos con código (Web Audio): no hay archivos que descargar.
// El navegador solo deja sonar después del primer toque, por eso unlock().

type Sfx = 'msg' | 'click' | 'coin' | 'success' | 'error' | 'good' | 'bad' | 'eat' | 'sip' | 'door' | 'achievement';

let ctx: AudioContext | null = null;
let sfxGain: GainNode;
let musicGain: GainNode;
let musicOn = true;
let sfxOn = true;
let musicTimer: number | null = null;
let nextBarTime = 0;
let bar = 0;

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  sfxGain = ctx.createGain();
  sfxGain.gain.value = 0.5;
  sfxGain.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.16;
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

function startMusic() {
  const c = ensure();
  if (!c || musicTimer != null) return;
  nextBarTime = c.currentTime + 0.2;
  musicGain.gain.setValueAtTime(0.16, c.currentTime);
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
