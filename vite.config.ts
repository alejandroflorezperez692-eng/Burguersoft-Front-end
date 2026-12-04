import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
    watch: {
      usePolling: true,
      interval: 1000,
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('firebase')) return 'firebase';
          if (id.includes('exceljs')) return 'exceljs';
          if (id.includes('jspdf')) return 'pdf';
          if (id.includes('lottie')) return 'lottie';
          if (id.includes('react-bootstrap') || id.includes('bootstrap')) return 'bootstrap';
        },
      },
    },
  },
})