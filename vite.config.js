import { defineConfig } from 'vite';

export default defineConfig({
  // Rutas relativas en el build → funciona abierto desde file:// o desde subdirectorios
  base: './',
});
