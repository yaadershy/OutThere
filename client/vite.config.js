import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { apiBasePath } from './src/api/basePath.js';

export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET, VITE_API_BASE_URL } = loadEnv(mode, process.cwd(), ['API_PROXY_', 'VITE_API_']);
  apiBasePath(VITE_API_BASE_URL);

  return {
    plugins: [react(), tailwindcss()],
    server: {
      strictPort: true,
      proxy: {
        '/api': API_PROXY_TARGET || 'http://127.0.0.1:5000',
      },
    },
  };
});
