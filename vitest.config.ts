import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Root tsconfig extends playground/.nuxt which may not exist until `dev:prepare`.
  esbuild: {
    tsconfigRaw: {
      compilerOptions: {
        target: 'ESNext',
        module: 'ESNext',
        moduleResolution: 'bundler',
        strict: true,
        skipLibCheck: true,
      },
    },
  },
  test: {
    environment: 'node',
    include: ['test/**/*.spec.ts'],
  },
})
