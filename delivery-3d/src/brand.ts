// Nombre, colores y logo de la app de delivery del juego. Se cambia aquí y cambia en la mochila, el uniforme y los textos.
export const APP = 'El Bigotes';
export const BRAND = { main: '#e2202c', worn: '#b8423f', edge: '#5e0a12' };

/** Logo de la mochila: el bigotón chueco de alguien que se comió el pedido, con migas y una gota de ají. Lienzo de 320 x 256. */
export function drawLogo(c: CanvasRenderingContext2D) {
  c.fillStyle = BRAND.main; c.fillRect(0, 0, 320, 256); c.lineJoin = c.lineCap = 'round';
  c.save(); c.translate(160, 92); c.rotate(-0.1);
  // Dos mitades desiguales: la izquierda se riza hacia arriba y la derecha, más larga, se cae
  const half = () => {
    c.beginPath(); c.moveTo(2, -26); c.bezierCurveTo(-22, -52, -66, -46, -86, -12); c.bezierCurveTo(-94, 2, -112, 4, -114, -12); c.bezierCurveTo(-116, -24, -104, -30, -98, -24); c.bezierCurveTo(-106, -48, -138, -38, -136, -8); c.bezierCurveTo(-134, 34, -84, 46, -48, 32); c.bezierCurveTo(-24, 24, -8, 12, 2, 2); c.closePath();
    c.moveTo(-2, -26); c.bezierCurveTo(24, -54, 74, -44, 92, -8); c.bezierCurveTo(102, 14, 118, 26, 138, 22); c.bezierCurveTo(134, 52, 92, 58, 58, 38); c.bezierCurveTo(32, 26, 10, 14, -2, 2); c.closePath();
  };
  half(); c.lineWidth = 16; c.strokeStyle = BRAND.edge; c.stroke(); c.fillStyle = '#fff6ea'; c.fill();
  // Pelos
  c.lineWidth = 4; c.strokeStyle = '#d9b9a4'; c.beginPath(); for (const [a, b, d, e] of [[-20, -22, -58, -20], [-24, -6, -72, 8], [22, -22, 60, -20], [28, -4, 78, 16]]) { c.moveTo(a, b); c.quadraticCurveTo((a + d) / 2, b - 6, d, e); } c.stroke();
  // Migas del pedido ajeno
  c.lineWidth = 4; c.strokeStyle = BRAND.edge; c.fillStyle = '#ffb52e'; for (const [x, y, r] of [[-52, 12, 9], [-34, -30, 6], [48, 6, 7], [-66, 58, 7], [26, 50, 6]]) { c.beginPath(); c.moveTo(x - r, y - r * 0.3); c.lineTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x + r * 0.2, y + r); c.closePath(); c.stroke(); c.fill(); }
  // Gota de ají que chorrea
  c.beginPath(); c.moveTo(84, 26); c.bezierCurveTo(82, 46, 70, 56, 72, 68); c.bezierCurveTo(74, 82, 98, 82, 98, 66); c.bezierCurveTo(98, 54, 92, 44, 98, 28); c.closePath(); c.lineWidth = 7; c.stroke(); c.fillStyle = '#ffd21f'; c.fill();
  c.restore();
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 50px "Arial Black", Arial, sans-serif'; c.lineWidth = 12; c.strokeStyle = BRAND.edge; c.fillStyle = '#ffffff'; c.strokeText('El Bigotes', 160, 214, 300); c.fillText('El Bigotes', 160, 214, 300);
}
