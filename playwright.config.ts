/// <reference types="node" />
import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Carga las variables de .env (E2E_EMAIL, E2E_PASSWORD) en process.env.
 * Usa la API nativa de Node (>= 20.12), sin necesidad de dotenv.
 * Si el archivo no existe (p. ej. en CI), se usan las variables del entorno.
 */
const envFile = path.resolve(__dirname, '.env');
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

/**
 * Tests que necesitan sesión iniciada: solo se ejecutan en el proyecto
 * 'authenticated'. Cada uno hace login por API usando el `test` de
 * e2e/fixtures.ts (no se reutiliza storageState porque el backend rota
 * el refresh_token).
 */
const AUTH_TESTS = [/reservation\.spec\.ts/, /my-reservations\.spec\.ts/];

/**
 * Tests de API (sin navegador): solo se ejecutan en el proyecto 'api',
 * que apunta directamente al backend de Spring Boot.
 */
const API_TESTS = [/api\.spec\.ts/];

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './e2e',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: 'html',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('')`. */
    // baseURL: 'http://localhost:3000',

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
    baseURL: 'http://localhost:4200',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      testIgnore: [...AUTH_TESTS, ...API_TESTS],
      use: {
        ...devices['Desktop Chrome'],
      },
    },

    {
      name: 'authenticated',
      testMatch: AUTH_TESTS,
      use: {
        ...devices['Desktop Chrome'],
      },
    },
    {
      name: 'firefox',
      testIgnore: [...AUTH_TESTS, ...API_TESTS],
      use: { ...devices['Desktop Firefox'] },
    },

    {
      name: 'webkit',
      testIgnore: [...AUTH_TESTS, ...API_TESTS],
      use: { ...devices['Desktop Safari'] },
    },
    {
      name: 'api',
      testMatch: API_TESTS,
      use: {
        baseURL: process.env.E2E_API_URL ?? 'http://localhost:8080',
      },
    },
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
    },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});
