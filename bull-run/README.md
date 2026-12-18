# Bull Run

Simulador de inversionista: empiezas con $0 y un trabajo de repartidor, pagas tus gastos,
estudias para conseguir mejores trabajos, ahorras en el banco e inviertes en la bolsa
mientras el mercado se mueve en tiempo real con noticias y rumores.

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
- `src/ui/` — pantallas, textos en español e inglés y formato de números.
- `tests/` — pruebas del motor.

## Qué trae el prototipo (fase 1a)

- Mercado en tiempo real con pausa y velocidades x1, x2, x4 (1 día = 20 segundos en x1).
- 10 empresas ficticias en 5 sectores, con noticias, rumores, euforia y pánico.
- Trabajo de repartidor que mejora con bici y cursos; sueldo diario.
- Gastos semanales (vivienda, transporte, comida, ocio, seguro) que dan bienestar y contactos.
- Cuenta de ahorro sin riesgo (4% al año) y deuda automática si no alcanza.
- Etapas de vida, modo educativo y español/inglés.
- Guardado automático en el dispositivo.

Esto es un juego, no es consejo financiero.
