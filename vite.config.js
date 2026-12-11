import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Builds the Vue front-end into dist/, which the Node server delivers.
export default defineConfig({
  root: 'client',
  plugins: [vue()],
  build: { outDir: '../dist', emptyOutDir: true },
  server: {
    port: 5173,
    allowedHosts: true,
    proxy: {
      // Hot-reload while developing: Vite on :5173, Node on :3000
      '^/(?!@|src/|node_modules/|assets/).*/api/.*': { target: 'http://localhost:3000', changeOrigin: false },
      '/api': { target: 'http://localhost:3000', changeOrigin: false },
      '/uploads': { target: 'http://localhost:3000', changeOrigin: false },
    },
  },
})
