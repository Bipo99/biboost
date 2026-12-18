import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Tailwind serve solo ai grafici Bklit UI delle dashboard (vedi src/styles/charts.css)
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
  server: {
    port: 5180,
    // link pubblico live via `cloudflared tunnel --url http://localhost:5180`
    allowedHosts: ['.trycloudflare.com'],
    proxy: { '/api': 'http://localhost:5181' },
  },
});
