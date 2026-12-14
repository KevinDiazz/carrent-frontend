import {
  test,
  expect,
  request as playwrightRequest,
  type APIRequestContext,
  type APIResponse,
} from '@playwright/test';

/**
 * API Testing de CarRent: se prueba directamente la API REST de Spring Boot,
 * sin abrir Angular ni usar un navegador.
 *
 * Se ejecuta en el proyecto 'api' de playwright.config.ts, que pone
 * baseURL = E2E_API_URL (por defecto http://localhost:8080). Por eso las
 * rutas son relativas: request.get('/offices').
 *
 * Requiere el backend arrancado y E2E_EMAIL / E2E_PASSWORD en .env.
 */

const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8080';
const EMAIL = process.env.E2E_EMAIL!;
const PASSWORD = process.env.E2E_PASSWORD!;

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/** Fecha en formato yyyy-MM-dd dentro de `days` días. */
function daysFromNow(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);

  return formatDate(date);
}

/**
 * El login no devuelve el JWT en el JSON: lo manda en la cookie
 * `access_token` (cabecera Set-Cookie). La sacamos de ahí para enviarla
 * después como `Authorization: Bearer <token>`, que el backend también acepta.
 */
function getAccessToken(response: APIResponse): string {
  const cookie = response
    .headersArray()
    .find(
      (header) =>
        header.name.toLowerCase() === 'set-cookie' &&
        header.value.startsWith('access_token='),
    );

  expect(cookie, 'El login no devolvió la cookie access_token').toBeDefined();

  return cookie!.value.split(';')[0].replace('access_token=', '');
}

/**
 * Hace login en un APIRequestContext propio y lo descarta, para que sus
 * cookies no se mezclen con el `request` del test. Así las peticiones del
 * test solo van autenticadas por la cabecera Authorization que les pongamos.
 */
async function login(): Promise<string> {
  const context = await playwrightRequest.newContext({ baseURL: API_URL });

  try {
    const response = await context.post('/auth/login', {
      data: { email: EMAIL, password: PASSWORD },
    });

    expect(
      response.ok(),
      `Login por API falló (${response.status()}). Revisa E2E_EMAIL / E2E_PASSWORD en .env`,
    ).toBeTruthy();

    return getAccessToken(response);
  } finally {
    await context.dispose();
  }
}

/**
 * El backend tiene protección CSRF en todo lo que no es /auth/**: los POST,
 * PUT y DELETE necesitan la cabecera X-XSRF-TOKEN con el valor de la cookie
 * XSRF-TOKEN (igual que hace csrf.interceptor.ts en Angular).
 *
 * Esa cookie solo llega cuando el backend rechaza con 403 una petición sin
 * token. Hacemos esa petición a propósito, guardamos el token y el `request`
 * del test se queda también con la cookie para las siguientes peticiones.
 */
async function getCsrfToken(
  request: APIRequestContext,
  headers: Record<string, string>,
): Promise<string> {
  const response = await request.post('/reservations', { headers, data: {} });

  expect(response.status()).toBe(403);

  const cookie = response
    .headersArray()
    .find(
      (header) =>
        header.name.toLowerCase() === 'set-cookie' && header.value.startsWith('XSRF-TOKEN='),
    );

  expect(cookie, 'El backend no devolvió la cookie XSRF-TOKEN').toBeDefined();

  return decodeURIComponent(cookie!.value.split(';')[0].replace('XSRF-TOKEN=', ''));
}

/** Login + token CSRF: cabeceras listas para POST / DELETE protegidos. */
async function authHeaders(request: APIRequestContext): Promise<Record<string, string>> {
  const headers = { Authorization: `Bearer ${await login()}` };
  const csrfToken = await getCsrfToken(request, headers);

  return { ...headers, 'X-XSRF-TOKEN': csrfToken };
}

test.describe('Coches disponibles - GET /cars/available', () => {
  test('should get available cars', async ({ request }) => {
    const response = await request.get('/cars/available', {
      params: {
        startDate: daysFromNow(7),
        endDate: daysFromNow(10),
        officeId: 1,
      },
    });

    expect(response.status()).toBe(200);

    const cars = await response.json();

    expect(Array.isArray(cars)).toBeTruthy();
    expect(cars.length).toBeGreaterThan(0);

    // Propiedades del DTO CarAvailabilityResponse
    expect(cars[0]).toHaveProperty('carModelId');
    expect(cars[0]).toHaveProperty('brand');
    expect(cars[0]).toHaveProperty('model');
    expect(cars[0]).toHaveProperty('fuelType');
    expect(cars[0]).toHaveProperty('transmission');
    expect(cars[0]).toHaveProperty('pricePerDay');
    expect(cars[0].availableCars).toBeGreaterThan(0);
  });

  test('should return 400 when a required param is missing', async ({ request }) => {
    const response = await request.get('/cars/available', {
      params: {
        startDate: daysFromNow(7),
        endDate: daysFromNow(10),
        // falta officeId
      },
    });

    expect(response.status()).toBe(400);
  });
});

test.describe('Oficinas - GET /offices', () => {
  test('should get offices without authentication', async ({ request }) => {
    const response = await request.get('/offices');

    expect(response.ok()).toBeTruthy();

    const offices = await response.json();

    expect(offices.length).toBeGreaterThan(0);
    expect(offices[0]).toHaveProperty('id');
    expect(offices[0]).toHaveProperty('name');
    expect(offices[0]).toHaveProperty('address');
    expect(offices[0]).toHaveProperty('city');
    expect(offices[0]).toHaveProperty('phone');
  });
});

test.describe('Registro - POST /auth/register', () => {
  test('should register a user', async ({ request }) => {
    // Email único en cada ejecución para no chocar con usuarios existentes
    const email = `api-test-${Date.now()}@example.com`;

    const response = await request.post('/auth/register', {
      data: {
        name: 'API Test User',
        email,
        password: 'Password123!',
      },
    });

    expect(response.status()).toBe(201);

    const user = await response.json();

    expect(user.email).toBe(email);
    expect(user.name).toBe('API Test User');
    expect(user.role).toBe('USER');
    expect(user).not.toHaveProperty('password');
  });

  test('should return 409 when the email is already registered', async ({ request }) => {
    const response = await request.post('/auth/register', {
      data: {
        name: 'Duplicated User',
        email: EMAIL,
        password: 'Password123!',
      },
    });

    expect(response.status()).toBe(409);
  });

  test('should return 400 with validation errors', async ({ request }) => {
    const response = await request.post('/auth/register', {
      data: {
        name: '',
        email: 'no-es-un-email',
        password: '123',
      },
    });

    expect(response.status()).toBe(400);

    const body = await response.json();

    expect(body.status).toBe(400);
    expect(body.errors).toHaveProperty('name');
    expect(body.errors).toHaveProperty('email');
    expect(body.errors).toHaveProperty('password');
  });
});

test.describe('Login - POST /auth/login', () => {
  test('should login and return the JWT in a cookie', async ({ request }) => {
    const response = await request.post('/auth/login', {
      data: { email: EMAIL, password: PASSWORD },
    });

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.email).toBe(EMAIL);
    expect(body).toHaveProperty('name');
    expect(body).toHaveProperty('role');

    // El token no viaja en el JSON, sino en la cookie access_token
    const token = getAccessToken(response);

    // Un JWT tiene tres partes separadas por puntos: header.payload.firma
    expect(token.split('.')).toHaveLength(3);
  });

  test('should return 401 with wrong password', async ({ request }) => {
    const response = await request.post('/auth/login', {
      data: { email: EMAIL, password: 'contraseña-incorrecta' },
    });

    expect(response.status()).toBe(401);
  });
});

test.describe('Endpoints protegidos con JWT', () => {
  test('should return 401 without token', async ({ request }) => {
    const response = await request.get('/reservations');

    expect(response.status()).toBe(401);
  });

  test('should get my reservations with a Bearer token', async ({ request }) => {
    // El `request` del test no tiene cookies: solo va autenticado por la cabecera
    const token = await login();

    const response = await request.get('/reservations', {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(response.status()).toBe(200);
    expect(Array.isArray(await response.json())).toBeTruthy();
  });

  test('should return 403 when a USER calls an ADMIN endpoint', async ({ request }) => {
    const loginResponse = await request.post('/auth/login', {
      data: { email: EMAIL, password: PASSWORD },
    });
    const { role } = await loginResponse.json();

    test.skip(role !== 'USER', 'El usuario de E2E es ADMIN');

    const response = await request.get('/cars', {
      headers: { Authorization: `Bearer ${getAccessToken(loginResponse)}` },
    });

    expect(response.status()).toBe(403);
  });

  test('should return 403 on POST without CSRF token, even with a valid JWT', async ({
    request,
  }) => {
    const token = await login();

    const response = await request.post('/reservations', {
      headers: { Authorization: `Bearer ${token}` },
      data: {},
    });

    expect(response.status()).toBe(403);
  });
});

test.describe('Reservas - CRUD /reservations', () => {
  test('should create, read and cancel a reservation', async ({ request }) => {
    const headers = await authHeaders(request);

    // Fechas lejanas para no chocar con reservas reales
    const startDate = daysFromNow(60);
    const endDate = daysFromNow(63);
    const officeId = 1;

    const car = await test.step('buscar un coche disponible', async () => {
      const response = await request.get('/cars/available', {
        params: { startDate, endDate, officeId },
      });
      expect(response.ok()).toBeTruthy();

      const cars = await response.json();
      expect(cars.length).toBeGreaterThan(0);

      return cars[0];
    });

    const reservation = await test.step('POST /reservations crea la reserva', async () => {
      const response = await request.post('/reservations', {
        headers,
        data: {
          carModelId: car.carModelId,
          officeId,
          fuelType: car.fuelType,
          transmission: car.transmission,
          startDate,
          endDate,
          pickupTime: '09:00',
          returnTime: '21:00',
        },
      });

      expect(response.status()).toBe(201);

      const body = await response.json();

      expect(body.id).toBeDefined();
      expect(body.brand).toBe(car.brand);
      expect(body.model).toBe(car.model);
      expect(body.startDate).toBe(startDate);
      expect(body.endDate).toBe(endDate);
      expect(body.status).toBe('CONFIRMED');

      return body;
    });

    await test.step('GET /reservations/{id} devuelve la reserva', async () => {
      const response = await request.get(`/reservations/${reservation.id}`, { headers });

      expect(response.status()).toBe(200);
      expect((await response.json()).id).toBe(reservation.id);
    });

    await test.step('DELETE /reservations/{id} la cancela', async () => {
      const response = await request.delete(`/reservations/${reservation.id}`, { headers });

      expect(response.status()).toBe(204);
    });

    await test.step('cancelar otra vez devuelve 409', async () => {
      const response = await request.delete(`/reservations/${reservation.id}`, { headers });

      expect(response.status()).toBe(409);
    });
  });

  test('should return 400 when start date is after end date', async ({ request }) => {
    const response = await request.post('/reservations', {
      headers: await authHeaders(request),
      data: {
        carModelId: 1,
        officeId: 1,
        fuelType: 'Gasolina',
        transmission: 'Manual',
        startDate: daysFromNow(20),
        endDate: daysFromNow(15),
        pickupTime: '09:00',
        returnTime: '21:00',
      },
    });

    expect(response.status()).toBe(400);
  });

  test('should return 404 for a reservation that does not exist', async ({ request }) => {
    const token = await login();

    const response = await request.get('/reservations/999999999', {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(response.status()).toBe(404);
  });
});
