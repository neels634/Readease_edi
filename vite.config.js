// Builds the extension UI pages (popup, options, onboarding, side panel).
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '',
  publicDir: 'public',
  define: { __RF_DEV__: JSON.stringify(process.env.RF_DEV === '1') },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome116',
    sourcemap: process.env.RF_DEV === '1',
    rollupOptions: {
      input: {
        popup: resolve('src/popup/index.html'),
        options: resolve('src/options/index.html'),
        onboarding: resolve('src/onboarding/index.html'),
        sidepanel: resolve('src/sidepanel/index.html'),
      },
    },
  },
});
