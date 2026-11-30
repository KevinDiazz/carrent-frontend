import { test, expect } from './fixtures';

test('should start authenticated', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByText('Kevin')
  ).toBeVisible();

  await expect(
    page.getByRole('button', {
      name: 'Cerrar sesión',
    })
  ).toBeVisible();
});