import { defineConfig } from 'vitest/config';

// Content scripts cannot import other files, so each script is built alone into one file.
export default defineConfig(({ mode }) => {
  const isWorker = mode === 'worker';
  return {
    publicDir: isWorker ? false : 'public',
    build: {
      outDir: 'dist',
      emptyOutDir: !isWorker,
      target: 'chrome120',
      minify: false,
      rollupOptions: {
        input: isWorker ? 'src/worker/index.ts' : 'src/content/index.ts',
        output: { format: 'iife', entryFileNames: isWorker ? 'worker.js' : 'content.js' },
      },
    },
    test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
  };
});
