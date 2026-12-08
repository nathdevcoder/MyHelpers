import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

// `vite build` makes the main library (ESM + the browser bundle). `vite build --mode structures` adds
// dist/structures.js, the separate '@nathdevcoder/myhelpers/structures' entry, which stays out of the browser bundle.
export default defineConfig(({ mode }) => ({
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: mode !== 'structures',
    sourcemap: true,
    lib:
      mode === 'structures'
        ? { entry: resolve(import.meta.dirname, 'src/structures/index.ts'), formats: ['es'], fileName: () => 'structures.js' }
        : {
            entry: resolve(import.meta.dirname, 'src/index.ts'),
            name: 'MyHelpers',
            formats: ['es', 'iife'],
            fileName: (format) => (format === 'es' ? 'myhelpers.js' : `myhelpers.${format}.js`),
          },
  },
  test: {
    root: import.meta.dirname,
    environment: 'jsdom',
    globals: true,
    include: ['tests/**/*.test.ts'],
    restoreMocks: true,
  },
}))
