# Bull Run

Simulador de vida e inversionista: mueves a tu personaje por su casa (vista isométrica),
lo cuidas (hambre, energía, ánimo), sales a trabajar y desde su PC inviertes en la bolsa,
ahorras, te inscribes en cursos, eliges tus gastos y compras muebles y setup.

Juego web (HTML5 + TypeScript). Funciona en PC y celular; más adelante se empaqueta para
Google Play y Steam.

## Comandos

```bash
npm install      # instalar dependencias (una sola vez)
npm run dev      # abrir el juego en modo desarrollo
npm test         # pruebas del motor del juego
npm run build    # genera dist/index.html: el juego completo en un solo archivo
```

## Carpetas

- `src/game/` — motor del juego: precios, sueldo, gastos, banco, noticias (sin pantalla).
- `src/ui/` — la casa (`scene.ts`), el personaje (`avatar.ts`), la interfaz y la PC (`app.ts`), textos ES/EN.
- `tests/` — pruebas del motor.

## Qué trae el prototipo (v0.2)

- Casa isométrica dibujada con código; el personaje se mueve con clic/toque, WASD o joystick.
- Creador de personaje (nombre, piel, pelo, peinado, polo, pantalón).
- Necesidades: hambre, energía y ánimo. Cama, cocina, sala, escritorio y puerta (trabajo).
- Tienda de muebles con niveles y decoración.
- Reloj del juego: 1 día ≈ 2 minutos en x1; dormir, trabajar y estudiar adelantan el reloj.
- Mercado en tiempo real con pausa y velocidades x1, x2, x4.
- 10 empresas ficticias en 5 sectores, con noticias, rumores, euforia y pánico.
- Trabajo por turnos de 8 horas que mejora con bici y cursos.
- Gastos semanales (vivienda, transporte, comida, ocio, seguro) que dan bienestar y contactos.
- Cuenta de ahorro sin riesgo (4% al año) y deuda automática si no alcanza.
- Etapas de vida, modo educativo y español/inglés.
- Guardado automático en el dispositivo.

Esto es un juego, no es consejo financiero.
