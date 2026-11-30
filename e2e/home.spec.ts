import { test, expect } from '@playwright/test';


test('should load CarRent', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('CarrentFrontend');
});
