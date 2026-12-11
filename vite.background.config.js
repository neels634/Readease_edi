// Background service worker: a single ES module file.
import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  define: { __RF_DEV__: JSON.stringify(process.env.RF_DEV === '1') },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'chrome116',
    lib: { entry: 'src/background/index.js', formats: ['es'], fileName: () => 'background.js' },
  },
});
