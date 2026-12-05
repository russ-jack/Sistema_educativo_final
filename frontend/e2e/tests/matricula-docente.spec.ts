import { test, expect, type Page } from '@playwright/test';
import { capture, DashboardPage, LoginPage } from '../pages/AppPages';

const API = 'http://localhost:9090/api';

async function apiLogin(page: Page, dni: string, contrasena: string): Promise<string> {
  const response = await page.request.post(`${API}/auth/login`, {
    data: { dni, contrasena }
  });
  expect(response.ok()).toBeTruthy();
  const body = await response.json() as { token: string };
  return body.token;
}

function headers(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/**
 * Deja a la alumna demo (74859612) solo con su matrícula semilla y sin
 * solicitudes de matrícula pendientes, para que la prueba sea repetible.
 */
async function resetMatriculaDemo(page: Page): Promise<void> {
  const adminToken = await apiLogin(page, '00000000', 'admin123');

  const solicitudesResponse = await page.request.get(`${API}/solicitudes`, {
    headers: headers(adminToken)
  });
  const solicitudes = await solicitudesResponse.json() as Array<{
    idSolicitud: number;
    tipo: string;
    estado: string;
    solicitante: { dni: string };
  }>;
  for (const solicitud of solicitudes) {
    if (solicitud.tipo === 'MATRICULA' && solicitud.estado === 'PENDIENTE'
      && solicitud.solicitante.dni === '74859612') {
      await page.request.put(`${API}/solicitudes/${solicitud.idSolicitud}/revision`, {
        headers: headers(adminToken),
        data: {
          decision: 'RECHAZADA',
          comentarioRevision: 'Limpieza automática de una ejecución anterior de Playwright.'
        }
      });
    }
  }

  const matriculasResponse = await page.request.get(`${API}/matriculas/alumno/2`, {
    headers: headers(adminToken)
  });
  const matriculas = await matriculasResponse.json() as Array<{
    idMatricula: number;
    seccion: { idSeccion: number };
  }>;
  for (const matricula of matriculas) {
    if (matricula.seccion.idSeccion !== 1) {
      await page.request.delete(`${API}/matriculas/${matricula.idMatricula}`, {
        headers: headers(adminToken)
      });
    }
  }
}

test('PF-13: registro público crea una cuenta de ALUMNO y entra a la oferta académica', async ({ page }, testInfo) => {
  const suffix = Date.now().toString().slice(-8);
  const dni = suffix;
  const email = `e2e${suffix}@idat.edu.pe`;

  try {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Crear cuenta de alumno' }).click();
    await expect(page).toHaveURL(/\/registro$/);

    await page.getByLabel('DNI', { exact: true }).fill(dni);
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Nombres', { exact: true }).fill('Alumno E2E');
    await page.getByLabel('Apellidos', { exact: true }).fill('Registro');
    await page.getByLabel('Contraseña', { exact: true }).fill('clave123');
    await page.getByLabel('Confirmar contraseña').fill('clave123');
    await capture(page, testInfo, '18-registro-publico-alumno');

    await page.getByRole('button', { name: 'Registrarme como alumno' }).click();
    await expect(page).toHaveURL(/\/dashboard\/oferta$/);
    await expect(page.getByRole('heading', { name: 'Oferta Académica', exact: true })).toBeVisible();
    await capture(page, testInfo, '19-oferta-academica');

    // La cuenta recién creada también puede iniciar sesión por API.
    const nuevoToken = await apiLogin(page, dni, 'clave123');
    expect(nuevoToken.length).toBeGreaterThan(20);

    const adminToken = await apiLogin(page, '00000000', 'admin123');
    const usersResponse = await page.request.get(`${API}/users`, { headers: headers(adminToken) });
    const users = await usersResponse.json() as Array<{
      idUsuario: number;
      dni: string;
      rol: { nombreRol: string };
    }>;
    const creado = users.find(usuario => usuario.dni === dni);
    expect(creado).toBeDefined();
    expect(creado!.rol.nombreRol).toBe('ALUMNO');
  } finally {
    const adminToken = await apiLogin(page, '00000000', 'admin123');
    const usersResponse = await page.request.get(`${API}/users`, { headers: headers(adminToken) });
    const users = await usersResponse.json() as Array<{ idUsuario: number; dni: string }>;
    const creado = users.find(usuario => usuario.dni === dni);
    if (creado) {
      const deleted = await page.request.delete(`${API}/users/${creado.idUsuario}`, {
        headers: headers(adminToken)
      });
      expect(deleted.status()).toBe(204);
    }
  }
});

test('PF-14: ALUMNO solicita matrícula desde la oferta y DOCENTE la acepta en Mi Clase', async ({ page }, testInfo) => {
  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);

  try {
    await resetMatriculaDemo(page);
    await login.goto();
    await login.loginAndWait('74859612', 'est123');
    await dashboard.goToOffer();

    const card = page.locator('.offer-card').filter({ hasText: '4to Ciclo - Turno Noche B' });
    await expect(card).toBeVisible();
    await expect(card.getByText('Base de Datos Avanzadas')).toBeVisible();
    await card.getByRole('button', { name: 'Solicitar matrícula' }).click();
    await page.getByLabel('Motivo de la solicitud').fill('Solicitud E2E de matrícula en 4to ciclo.');
    await page.getByRole('button', { name: 'Confirmar solicitud' }).click();
    await expect(page.getByText(/Solicitud enviada/)).toBeVisible();
    await capture(page, testInfo, '20-solicitud-matricula-enviada');

    await dashboard.logout();
    await login.loginAndWait('11111111', 'profe123');
    await dashboard.goToMyClasses();

    const clase = page.locator('.class-card').filter({ hasText: '4to Ciclo - Turno Noche B' });
    const alumnosIniciales = await clase.locator('.roster tbody tr').count();
    await expect(clase.locator('.request-item')).toHaveCount(1);
    await capture(page, testInfo, '21-mi-clase-solicitud-pendiente');

    await clase.getByRole('button', { name: 'Aprobar', exact: true }).click();
    await page.getByLabel('Comentario de revisión').fill('Matrícula aceptada por el docente de la sección.');
    await page.getByRole('button', { name: 'Confirmar aprobación' }).click();
    await expect(page.getByText(/Matrícula aprobada/)).toBeVisible();
    await expect(clase.locator('.roster tbody tr')).toHaveCount(alumnosIniciales + 1);
    await expect(clase.locator('.request-item')).toHaveCount(0);
    await capture(page, testInfo, '22-mi-clase-alumno-aprobado');
  } finally {
    const adminToken = await apiLogin(page, '00000000', 'admin123');
    const response = await page.request.get(`${API}/matriculas/alumno/2`, { headers: headers(adminToken) });
    const matriculas = await response.json() as Array<{
      idMatricula: number;
      seccion: { idSeccion: number };
    }>;
    for (const matricula of matriculas) {
      if (matricula.seccion.idSeccion !== 1) {
        await page.request.delete(`${API}/matriculas/${matricula.idMatricula}`, {
          headers: headers(adminToken)
        });
      }
    }
  }
});

test('PF-15: DOCENTE pulsa Editar y el formulario de la nota queda visible', async ({ page }, testInfo) => {
  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);

  await login.goto();
  await login.loginAndWait('11111111', 'profe123');
  await dashboard.goToEnrollments();

  const fila = page.getByRole('row').filter({ hasText: 'Evaluación Continua 1' });
  await fila.getByRole('button', { name: 'Editar' }).click();
  await expect(page.getByRole('heading', { name: 'Editar Evaluación' })).toBeInViewport();
  await capture(page, testInfo, '23-docente-editar-nota');

  await page.getByLabel('Calificación (0 - 20)').fill('18');
  await page.getByRole('button', { name: 'Actualizar Nota' }).click();
  await expect(page.getByText('Nota actualizada correctamente.')).toBeVisible();
});
