// Guardado en el dispositivo (localStorage). Más adelante: guardado en la nube.
import { emptyMeta, type Meta } from './achievements';
import type { GameState } from './types';

const KEY = 'bullrun.save.v2';

export function saveGame(s: GameState) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...s, inbox: [] }));
  } catch {
    /* sin espacio o modo privado: se sigue jugando sin guardar */
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    return s.version === 2 ? s : null;
  } catch {
    return null;
  }
}

export function deleteSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nada */
  }
}

const META_KEY = 'bullrun.meta';

/** Logros y récords: sobreviven a una partida perdida. */
export function loadMeta(): Meta {
  try {
    const raw = localStorage.getItem(META_KEY);
    return raw ? { ...emptyMeta(), ...(JSON.parse(raw) as Meta) } : emptyMeta();
  } catch {
    return emptyMeta();
  }
}

export function saveMeta(m: Meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(m));
  } catch {
    /* nada */
  }
}
