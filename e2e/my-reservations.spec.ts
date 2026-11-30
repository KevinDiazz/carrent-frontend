import { test, expect } from './fixtures';

// Requiere sesión iniciada: el `test` de ./fixtures hace login antes de cada test.

test.describe('Mis reservas', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');

    await page.getByRole('link', { name: 'Mis reservas' }).click();

    await expect(page).toHaveURL('/reservations');
    await expect(
      page.getByRole('heading', { name: 'Mis reservas' })
    ).toBeVisible();
  });

  test('should show the Confirmadas and Canceladas tabs', async ({ page }) => {
    // Los botones incluyen el contador, p. ej. "Confirmadas (2)"
    await expect(
      page.getByRole('button', { name: /Confirmadas/ })
    ).toBeVisible();

    await expect(
      page.getByRole('button', { name: /Canceladas/ })
    ).toBeVisible();
  });
});
