/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';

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
    coverage: {
      include: ['src/**'],
      exclude: ['src/**/*.test.*', 'src/test/**', 'src/main.jsx'],
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'app',
          // Limiter les démarrages simultanés de jsdom sur les postes lents.
          maxWorkers: 2,
          environment: 'jsdom',
          globals: true,
          setupFiles: './src/test/setup.js',
          css: false,
          // jsdom est lent à créer sur ce poste : un seul environnement par worker,
          // l'isolation entre fichiers étant gardée par vmThreads.
          pool: 'vmThreads',
        },
      },
      {
        extends: true,
        // Storybook peut déjà occuper le port de test de Vitest (23315).
        server: { strictPort: false },
        plugins: [
          // The plugin will run tests for the stories defined in your Storybook config
          // See options at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon#storybooktest
          storybookTest({ configDir: path.join(import.meta.dirname, '.storybook') }),
        ],
        test: {
          name: 'storybook',
          // Éviter les contrôles d’accessibilité concurrents dans Chromium.
          fileParallelism: false,
          browser: {
            enabled: true,
            headless: true,
            // Laisser Chromium et Vite démarrer à froid sur les postes lents.
            connectTimeout: 180_000,
            provider: playwright({}),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
})
