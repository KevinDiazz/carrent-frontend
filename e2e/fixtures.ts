import { test as base, expect } from '@playwright/test';

/**
 * El backend rota el refresh_token cada vez que se usa, así que no se puede
 * reutilizar una sesión guardada (storageState) entre tests: solo el primero
 * conservaría la sesión.
 *
 * Por eso, cada test que importe este `test` inicia su propia sesión llamando
 * directamente a la API de login. Las cookies (access_token / refresh_token)
 * quedan en el contexto del navegador y la app arranca ya autenticada.
 */
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8080';

export const test = base.extend({
  context: async ({ context }, use) => {
    const response = await context.request.post(`${API_URL}/auth/login`, {
      data: {
        email: process.env.E2E_EMAIL,
        password: process.env.E2E_PASSWORD,
      },
    });

    expect(
      response.ok(),
      `Login por API falló (${response.status()}). Revisa E2E_EMAIL / E2E_PASSWORD en .env`
    ).toBeTruthy();

    await use(context);
  },
});

export { expect };
