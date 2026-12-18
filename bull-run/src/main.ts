import './style.css';
import type { GameState } from './game/types';
import { startApp } from './ui/app';

// Si la página se actualiza a una versión nueva mientras se juega, se recupera la partida.
type Hot = { ready?: (f: (d: { s?: GameState }) => void) => void; data?: { s?: GameState }; snapshot?: (f: () => unknown) => void };
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
const start = (d: { s?: GameState }) => {
  const get = startApp(document.getElementById('app')!, d?.s);
  hot?.snapshot?.(() => ({ s: get() }));
};
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
