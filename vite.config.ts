import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    sourcemap: true,
    lib: {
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
})
