import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@supabase')) return 'supabase';
          if (id.includes('node_modules/chart.js') || id.includes('node_modules/react-chartjs-2')) {
            return 'charts';
          }
          if (id.includes('node_modules/jspdf') || id.includes('node_modules/html2canvas')) {
            return 'pdf';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router')
          ) {
            return 'vendor';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    pool: 'forks',
    setupFiles: ['./tests/setup.ts'],
    deps: {
      optimizer: {
        web: {
          enabled: true,
          include: ['lucide-react', 'react-router-dom', 'react-router', '@supabase/supabase-js'],
        },
      },
    },
    alias: {
      'react-router/dom': path.resolve(
        __dirname,
        'node_modules/react-router/dist/development/dom-export.mjs',
      ),
      'react-router-dom': path.resolve(
        __dirname,
        'node_modules/react-router-dom/dist/index.mjs',
      ),
      'react-router': path.resolve(
        __dirname,
        'node_modules/react-router/dist/development/index.mjs',
      ),
    },
  },
});
