import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The API runs on its own port in development, so proxy /api to it and the
// frontend can call relative URLs with no CORS setup.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});
