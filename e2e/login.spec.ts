import { test, expect, type Page } from '@playwright/test';

const EMAIL = process.env.E2E_EMAIL!;
const PASSWORD = process.env.E2E_PASSWORD!;

async function fillLogin(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
}

test.describe('Login', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await expect(
      page.getByRole('heading', { name: 'Iniciar sesión' })
    ).toBeVisible();
  });

  // ---------------------------------------------------------------
  // Login correcto
  // ---------------------------------------------------------------

  test('should log in with valid credentials and redirect to home', async ({ page }) => {
    await fillLogin(page, EMAIL, PASSWORD);

    await expect(page).toHaveURL('/');
    await expect(
      page.getByRole('button', { name: 'Cerrar sesión' })
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Iniciar sesión' })
    ).toBeHidden();
  });

  test('should redirect to returnUrl after logging in', async ({ page }) => {
    await page.goto('/login?returnUrl=/reservations');

    await fillLogin(page, EMAIL, PASSWORD);

    await expect(page).toHaveURL('/reservations');
    await expect(
      page.getByRole('heading', { name: 'Mis reservas' })
    ).toBeVisible();
  });

  // ---------------------------------------------------------------
  // Login incorrecto: credenciales rechazadas por el backend
  // ---------------------------------------------------------------

  test('should show an error with a wrong password', async ({ page }) => {
    await fillLogin(page, EMAIL, 'contraseña-incorrecta');

    await expect(
      page.getByText(/El email o la contraseña no son correctos/)
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('should show an error with an email that does not exist', async ({ page }) => {
    await fillLogin(page, 'no-existe-e2e@example.com', 'cualquier-cosa');

    await expect(
      page.getByText(/El email o la contraseña no son correctos/)
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  // ---------------------------------------------------------------
  // Login incorrecto: validación del formulario (no llega al backend)
  // ---------------------------------------------------------------

  test('should show required errors when submitting an empty form', async ({ page }) => {
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();

    await expect(page.getByText('El email es obligatorio.')).toBeVisible();
    await expect(page.getByText('La contraseña es obligatoria.')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('should show an error with an invalid email format', async ({ page }) => {
    let loginRequestSent = false;
    page.on('request', (req) => {
      if (req.url().includes('/auth/login')) loginRequestSent = true;
    });

    await fillLogin(page, 'esto-no-es-un-email', PASSWORD);

    await expect(page.getByText('Introduce un email válido.')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    expect(loginRequestSent).toBe(false);
  });
});
