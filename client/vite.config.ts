import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { inkrr } from '@azrodorza/inkrr/vite';

export default defineConfig({
  // Inkrr sets the theme and the language before first paint (inline script in <head>).
  plugins: [react(), inkrr({ app: 'starterr' })],
  server: {
    port: 5220,
    proxy: { '/api': 'http://localhost:3040' },
  },
  build: { sourcemap: false, target: 'es2022' },
});
