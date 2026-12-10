import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Builds straight into the ASP.NET Core wwwroot, so the C# app serves everything from one port.
export default defineConfig({
  plugins: [vue()],
  build: { outDir: '../wwwroot', emptyOutDir: true },
  server: {
    port: 5173,
    allowedHosts: true,
    // Hot-reload while developing: Vite on :5173, API on :5000 (Host header kept so tenant detection works)
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: false },
      '/uploads': { target: 'http://localhost:5000', changeOrigin: false },
    },
  },
})
