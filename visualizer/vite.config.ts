import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base so the built site works from any folder `swarm serve` uses.
  base: './',
  plugins: [react()],
  // The recorded Claude Code session is read from the lab kit's sample folder, outside this one.
  server: { fs: { allow: ['..'] } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
