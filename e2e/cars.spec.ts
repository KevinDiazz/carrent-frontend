import { test, expect } from '@playwright/test';

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}


test('should show message when no cars are available', async ({ page }) => {
  const today = new Date();

  const startDate = new Date(today);
  startDate.setDate(today.getDate() + 7);

  const endDate = new Date(today);
  endDate.setDate(today.getDate() + 10);

  const startDateString = formatDate(startDate);
  const endDateString = formatDate(endDate);

  await page.route('**/cars/available**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });

  await page.goto('/');

  await page.getByLabel('Oficina de recogida').selectOption('1');

  await page.getByLabel('Fecha de recogida').fill(startDateString);

  await page.getByLabel('Fecha de devolución').fill(endDateString);

  await page
    .getByRole('button', {
      name: 'Buscar coches',
    })
    .click();

  await expect(page).toHaveURL(
    `/cars?officeId=1&startDate=${startDateString}&endDate=${endDateString}&pickupTime=09:00&returnTime=21:00`,
  );

  await expect(
    page.getByRole('heading', {
      name: 'No hay coches disponibles',
    }),
  ).toBeVisible();
});

test('should redirect to login when trying to reserve without authentication', async ({ page }) => {
  const today = new Date();

  const startDate = new Date(today);
  startDate.setDate(today.getDate() + 7);

  const endDate = new Date(today);
  endDate.setDate(today.getDate() + 10);

  const startDateString = formatDate(startDate);
  const endDateString = formatDate(endDate);

  await page.goto('/');

  // Buscar coches
  await page
    .getByLabel('Oficina de recogida')
    .selectOption('1');

  await page
    .getByLabel('Fecha de recogida')
    .fill(startDateString);

  await page
    .getByLabel('Fecha de devolución')
    .fill(endDateString);

  await page
    .getByRole('button', {
      name: 'Buscar coches',
    })
    .click();

  // Pulsar reservar en la primera card
  await page
    .locator('app-available-car-card')
    .first()
    .getByRole('button', {
      name: 'Inicia sesión para reservar',
    })
    .click();

  // Comprobar redirección al login
  await expect(page).toHaveURL(/\/login/);
});