/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // `globals` lets Testing Library register its automatic cleanup after each test.
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
    css: false,
    restoreMocks: true,
  },
});
