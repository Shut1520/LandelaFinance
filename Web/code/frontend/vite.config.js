import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// AR-02 : en développement, Vite tourne à part et relaie /api vers FastAPI.
// AR-03 : écoute locale uniquement.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false } },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: false,
    // jsdom est lent à créer sur ce poste : un seul environnement par worker,
    // l'isolation entre fichiers étant gardée par vmThreads.
    pool: 'vmThreads',
    coverage: {
      include: ['src/**'],
      exclude: ['src/**/*.test.*', 'src/test/**', 'src/main.jsx'],
    },
  },
})
