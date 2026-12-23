import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Genera un solo archivo HTML con todo adentro: fácil de subir a la web
// y de empaquetar después para Google Play y Steam.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
});
