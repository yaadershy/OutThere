import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  envDir: false,
  plugins: [react()],
  test: {
    env: { VITE_API_BASE_URL: '/api/v1' },
  },
});
