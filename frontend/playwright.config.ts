import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  outputDir: '../evidencias/playwright/test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: '../evidencias/playwright/reporte-html', open: 'never' }],
    ['json', { outputFile: '../evidencias/playwright/resultados.json' }]
  ],
  use: {
    baseURL: 'http://localhost:4200',
    headless: true,
    viewport: { width: 1440, height: 1000 },
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: { mode: 'only-on-failure', fullPage: true },
    video: 'retain-on-failure'
  },
  webServer: {
    command: 'npm start -- --port 4200',
    url: 'http://localhost:4200/login',
    reuseExistingServer: true,
    timeout: 120_000
  }
});
