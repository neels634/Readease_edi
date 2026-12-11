// Content script: one self-contained IIFE (content scripts cannot be ES modules).
import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  define: { __RF_DEV__: JSON.stringify(process.env.RF_DEV === '1') },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'chrome116',
    sourcemap: process.env.RF_DEV === '1' ? 'inline' : false,
    lib: { entry: 'src/content/index.js', formats: ['iife'], name: 'ReadflowContent', fileName: () => 'content.js' },
  },
});
