import { test, expect } from '@playwright/test';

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