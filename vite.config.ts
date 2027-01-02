import { defineConfig } from 'vitest/config';

// Content scripts cannot import other files, so each script is built alone into one file.
export default defineConfig(({ mode }) => {
  const script = mode === 'worker' || mode === 'popup' ? mode : 'content';
  const isFirst = script === 'content';
  return {
    publicDir: isFirst ? 'public' : false,
    build: {
      outDir: 'dist',
      emptyOutDir: isFirst,
      target: 'chrome120',
      minify: false,
      rollupOptions: {
        input: `src/${script}/index.ts`,
        output: { format: 'iife', entryFileNames: `${script}.js` },
      },
    },
    test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
  };
});
