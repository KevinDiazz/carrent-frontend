import { test as setup, expect } from '@playwright/test';

setup('authenticate', async ({ page }) => {
  await page.goto('/login');

  await page
    .getByLabel('Email')
   .fill(process.env.E2E_EMAIL!);

  await page
    .getByLabel('Contraseña')
    .fill(process.env.E2E_PASSWORD!);

  await page
    .getByRole('button', {
      name: 'Iniciar sesión',
    })
    .click();

  await expect(page).toHaveURL('/');

  await expect(
    page.getByText('Kevin')
  ).toBeVisible();

  await page.context().storageState({
    path: 'playwright/.auth/user.json',
  });
});