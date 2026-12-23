import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // Set for the local backend only (.env or .env.localhost): forwards API calls to a backend on this machine
  const proxyTarget = loadEnv(mode, process.cwd(), 'DEV_').DEV_API_PROXY;

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: false,
      open: false,
      // changeOrigin stays off: Host then matches Origin and Spring sees no CORS
      proxy: proxyTarget
        ? { '/api': { target: proxyTarget, changeOrigin: false } }
        : undefined,
    },
    preview: {
      port: 4173,
    },
    build: {
      target: 'es2022',
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 700,
    },
  };
});
