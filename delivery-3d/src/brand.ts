// Nombre, colores y logo de la app de delivery del juego. Se cambia aquí y cambia en la mochila, el uniforme y los textos.
export const APP = 'El Bigotes';
export const BRAND = { main: '#e2202c', worn: '#b8423f', edge: '#5e0a12' };

/** Logo de la mochila: un cuy repartidor con casco y bigotes largos. Lienzo de 320 x 256. */
export function drawLogo(c: CanvasRenderingContext2D) {
  const oval = (x: number, y: number, rx: number, ry: number, col: string, a = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); c.fill(); };
  c.fillStyle = BRAND.main; c.fillRect(0, 0, 320, 256); c.lineCap = c.lineJoin = 'round';
  oval(92, 92, 22, 26, '#8a4a22', -0.5); oval(228, 92, 22, 26, '#8a4a22', 0.5); oval(93, 95, 12, 15, '#f3a9a0', -0.5); oval(227, 95, 12, 15, '#f3a9a0', 0.5);
  oval(160, 104, 74, 62, '#c9793a'); oval(160, 118, 33, 46, '#fff3df');
  // Casco
  c.fillStyle = '#d6ff3f'; c.beginPath(); c.ellipse(160, 74, 68, 54, 0, Math.PI, 0); c.fill(); c.fillStyle = BRAND.edge; c.fillRect(88, 70, 144, 10);
  for (const s of [-1, 1]) { oval(160 + s * 34, 102, 12, 14, '#17101f'); oval(160 + s * 34 + 4, 97, 4, 5, '#ffffff'); }
  oval(160, 116, 11, 8, '#d9596a'); c.fillStyle = '#ffffff'; c.fillRect(151, 134, 18, 17); c.strokeStyle = '#17101f'; c.lineWidth = 3; c.strokeRect(151, 134, 18, 17); c.beginPath(); c.moveTo(160, 134); c.lineTo(160, 151); c.stroke();
  // Bigotes rectos de roedor
  c.strokeStyle = '#ffffff'; c.lineWidth = 6; for (const s of [-1, 1]) for (const [y, e] of [[116, 98], [125, 125], [134, 152]]) { c.beginPath(); c.moveTo(160 + s * 24, y); c.lineTo(160 + s * 118, e); c.stroke(); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 50px "Arial Black", Arial, sans-serif'; c.lineWidth = 12; c.strokeStyle = BRAND.edge; c.fillStyle = '#ffffff'; c.strokeText('El Bigotes', 160, 212, 300); c.fillText('El Bigotes', 160, 212, 300);
}
