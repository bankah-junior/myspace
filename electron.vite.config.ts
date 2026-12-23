import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  main: {
    // Entry: src/main/index.ts. Dependencies (koffi, a native module) stay external.
  },
  preload: {
    build: {
      rolldownOptions: {
        // Sandboxed preload scripts must be CommonJS.
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  renderer: {
    // Entry: src/renderer/index.html
    plugins: [react()],
  },
});
