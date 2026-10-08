import { test, expect } from '@playwright/test';

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

test('should search for available cars', async ({ page }) => {
  const today = new Date();

  const startDate = new Date(today);
  startDate.setDate(today.getDate() + 7);

  const endDate = new Date(today);
  endDate.setDate(today.getDate() + 10);

  const startDateString = formatDate(startDate);
  const endDateString = formatDate(endDate);

  await page.goto('/');

  // Seleccionar oficina
  await page.getByLabel('Oficina de recogida').selectOption('1');

  // Seleccionar fechas
  await page.getByLabel('Fecha de recogida').fill(startDateString);

  await page.getByLabel('Fecha de devolución').fill(endDateString);

  // Buscar
  await page
    .getByRole('button', {
      name: 'Buscar coches',
    })
    .click();

  // Comprobar navegación
  await expect(page).toHaveURL(
    `/cars?officeId=1&startDate=${startDateString}&endDate=${endDateString}&pickupTime=09:00&returnTime=21:00`,
  );

  // Comprobar que estamos en la página de resultados
  await expect(
    page.getByRole('heading', {
      name: 'Encuentra tu coche',
    }),
  ).toBeVisible();

  await expect(page.locator('app-available-car-card').first()).toBeVisible();
});

test('should show an error when return date is before pickup date', async ({ page }) => {
  const today = new Date();

  const pickupDate = new Date(today);
  pickupDate.setDate(today.getDate() + 10);

  const returnDate = new Date(today);
  returnDate.setDate(today.getDate() + 5);

  await page.goto('/');

  // Seleccionar oficina
  await page.getByLabel('Oficina de recogida').selectOption('1');

  // Fecha de recogida posterior
  await page.getByLabel('Fecha de recogida').fill(formatDate(pickupDate));

  // Fecha de devolución anterior
  await page.getByLabel('Fecha de devolución').fill(formatDate(returnDate));

  // Buscar
  await page
    .getByRole('button', {
      name: 'Buscar coches',
    })
    .click();

  // Comprobar mensaje de error
  await expect(
    page.getByText('La fecha de devolución debe ser posterior a la fecha de recogida.'),
  ).toBeVisible();
});

test('should show an error when search fields are incomplete', async ({ page }) => {
  await page.goto('/');

  // Buscar sin completar los campos
  await page
    .getByRole('button', {
      name: 'Buscar coches',
    })
    .click();

  // Comprobar mensaje de error
  await expect(page.getByText('Selecciona una oficina y completa las fechas.')).toBeVisible();
});

test('should show an error when pickup date is before today', async ({ page }) => {
  const today = new Date();

  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  await page.goto('/');

  // Seleccionar oficina
  await page.getByLabel('Oficina de recogida').selectOption('1');

  // Fecha de recogida anterior a hoy
  await page.getByLabel('Fecha de recogida').fill(formatDate(yesterday));

  // Fecha de devolución posterior
  await page.getByLabel('Fecha de devolución').fill(formatDate(tomorrow));

  // Buscar
  await page
    .getByRole('button', {
      name: 'Buscar coches',
    })
    .click();

  // Comprobar mensaje de error
  await expect(page.getByText('La fecha de recogida no puede ser anterior a hoy.')).toBeVisible();
});
