import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  main: {
    // Entry: src/main/index.ts. Dependencies (koffi, a native module) stay external.
  },
  preload: {
    build: {
      // Sandboxed preloads can't load other files, so each one is bundled on its own.
      isolatedEntries: true,
      externalizeDeps: false,
      rolldownOptions: {
        input: {
          index: resolve('src/preload/index.ts'),
          detector: resolve('src/preload/detector.ts'),
          card: resolve('src/preload/card.ts'),
          break: resolve('src/preload/break.ts'),
        },
        // Sandboxed preload scripts must be CommonJS.
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  renderer: {
    plugins: [react()],
    build: {
      rolldownOptions: {
        input: {
          index: resolve('src/renderer/index.html'),
          detector: resolve('src/renderer/detector.html'),
          card: resolve('src/renderer/card.html'),
          break: resolve('src/renderer/break.html'),
          blocked: resolve('src/renderer/blocked.html'),
        },
      },
    },
  },
});
