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

async function createSection(page: Page, token: string, nombre: string) {
  const response = await page.request.post(`${API}/secciones`, {
    headers: headers(token),
    data: {
      nombreSeccion: nombre,
      periodoAcademico: '2026-II',
      capacidadMaxima: 30,
      estado: true
    }
  });
  expect(response.ok()).toBeTruthy();
  return await response.json() as { idSeccion: number; nombreSeccion: string };
}

async function enroll(page: Page, token: string, idAlumno: number, idSeccion: number, expectedStatus = 200) {
  const response = await page.request.post(`${API}/matriculas`, {
    headers: headers(token),
    data: { idAlumno, idSeccion }
  });
  expect(response.status()).toBe(expectedStatus);
}

test('PF-09: la quinta matrícula advierte y la sexta se bloquea', async ({ page }, testInfo) => {
  const createdSectionIds: number[] = [];
  let originalSecondSectionId = 0;
  let adminToken = '';
  const suffix = Date.now().toString().slice(-6);

  try {
    adminToken = await apiLogin(page, '00000000', 'admin123');
    const sections = await (await page.request.get(`${API}/secciones`, { headers: headers(adminToken) })).json() as Array<{
      idSeccion: number;
      nombreSeccion: string;
    }>;
    originalSecondSectionId = sections.find(s => s.nombreSeccion.startsWith('4to Ciclo'))!.idSeccion;

    for (const name of ['A', 'B', 'C', 'D']) {
      const section = await createSection(page, adminToken, `Sección E2E Límite ${name} ${suffix}`);
      createdSectionIds.push(section.idSeccion);
    }
    await enroll(page, adminToken, 1, originalSecondSectionId);
    await enroll(page, adminToken, 1, createdSectionIds[0]);
    await enroll(page, adminToken, 1, createdSectionIds[1]);

    const login = new LoginPage(page);
    const dashboard = new DashboardPage(page);
    await login.goto();
    await login.loginAndWait('00000000', 'admin123');
    await dashboard.goToEnrollments();
    await page.getByLabel('Alumno para Calificación', { exact: true }).selectOption({
      label: 'Russ Jack Tapia Apaza (22222222)'
    });
    await page.getByLabel('Alumno para Matrícula', { exact: true }).selectOption({
      label: 'Russ Jack Tapia Apaza'
    });
    await page.getByLabel('Sección', { exact: true }).selectOption({
      label: `Sección E2E Límite C ${suffix} (2026-II)`
    });
    await page.getByRole('button', { name: 'Registrar Matrícula' }).click();
    await expect(page.getByRole('status')).toContainText('Has alcanzado el máximo de 5 matrículas activas');
    await capture(page, testInfo, '11-quinta-matricula-advertencia');

    await page.getByLabel('Sección', { exact: true }).selectOption({
      label: `Sección E2E Límite D ${suffix} (2026-II)`
    });
    await page.getByRole('button', { name: 'Registrar Matrícula' }).click();
    await expect(page.getByRole('alert')).toContainText('Límite alcanzado: máximo 5 matrículas activas');
    await capture(page, testInfo, '12-sexta-matricula-bloqueada');
  } finally {
    if (adminToken) {
      const response = await page.request.get(`${API}/matriculas`, { headers: headers(adminToken) });
      const matriculas = await response.json() as Array<{
        idMatricula: number;
        alumno: { idAlumno: number };
        seccion: { idSeccion: number };
      }>;
      const sectionIdsToClean = [...createdSectionIds, originalSecondSectionId];
      for (const matricula of matriculas) {
        if (matricula.alumno.idAlumno === 1 && sectionIdsToClean.includes(matricula.seccion.idSeccion)) {
          await page.request.delete(`${API}/matriculas/${matricula.idMatricula}`, { headers: headers(adminToken) });
        }
      }
      for (const idSeccion of createdSectionIds) {
        await page.request.delete(`${API}/secciones/${idSeccion}`, { headers: headers(adminToken) });
      }
    }
  }
});

test('PF-10: ADMIN recibe un error visual al crear un horario que se cruza', async ({ page }, testInfo) => {
  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);
  await login.goto();
  await login.loginAndWait('00000000', 'admin123');
  await dashboard.goToRequests();

  await page.getByLabel('Curso activo').selectOption({
    label: 'Desarrollo de Interfaces 3 · 5to Ciclo - Turno Noche A (2026-II)'
  });
  await page.getByLabel('Día', { exact: true }).selectOption({ label: 'Lunes' });
  await page.getByLabel('Hora de inicio').fill('18:30');
  await page.getByLabel('Hora de fin').fill('19:30');
  await page.getByLabel('Aula', { exact: true }).fill('A999');
  await page.getByRole('button', { name: 'Crear horario', exact: true }).click();

  await expect(page.getByRole('alert')).toContainText('El horario se cruza con otro curso de la misma sección.');
  await capture(page, testInfo, '13-conflicto-horario');
});

test('PF-11: DOCENTE solicita cambio de horario y ADMIN lo aprueba', async ({ page }, testInfo) => {
  const motivo = `Cambio docente E2E ${Date.now()}`;
  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);
  await login.goto();
  await login.loginAndWait('11111111', 'profe123');
  await dashboard.goToRequests();

  await page.getByLabel('Curso asignado').selectOption({
    label: 'Desarrollo de Interfaces 3 · 5to Ciclo - Turno Noche A (2026-II)'
  });
  await page.getByLabel('Nuevo día').selectOption({ label: 'Viernes' });
  await page.getByLabel('Nueva hora de inicio').fill('20:00');
  await page.getByLabel('Nueva hora de fin').fill('22:00');
  await page.getByLabel('Nueva aula').fill('A105');
  await page.getByLabel('Motivo del cambio').fill(motivo);
  await page.getByRole('button', { name: 'Enviar solicitud', exact: true }).click();
  await expect(page.getByText('Solicitud de cambio de horario enviada correctamente.')).toBeVisible();
  await capture(page, testInfo, '14-solicitud-cambio-horario');

  await dashboard.logout();
  await login.loginAndWait('00000000', 'admin123');
  await dashboard.goToRequests();
  const requestRow = page.getByRole('row').filter({ hasText: motivo });
  await requestRow.getByRole('button', { name: /^Aprobar solicitud / }).click();
  await page.getByLabel('Comentario de revisión').fill('Horario validado por administración.');
  await page.getByRole('button', { name: 'Confirmar aprobación' }).click();
  await expect(page.getByText('Solicitud aprobada correctamente.')).toBeVisible();
  await capture(page, testInfo, '15-aprobacion-cambio-horario');

  const adminToken = await apiLogin(page, '00000000', 'admin123');
  const response = await page.request.get(`${API}/horarios`, { headers: headers(adminToken) });
  const horarios = await response.json() as Array<{
    idHorario: number;
    diaSemana: string;
    aula: string;
    curso: { nombre: string };
  }>;
  const created = horarios.find(h => h.diaSemana === 'VIERNES' && h.aula === 'A105'
    && h.curso.nombre === 'Desarrollo de Interfaces 3');
  expect(created).toBeDefined();
  const cleanup = await page.request.delete(`${API}/horarios/${created!.idHorario}`, {
    headers: headers(adminToken)
  });
  expect(cleanup.status()).toBe(204);
});

test('PF-12: ALUMNO solicita rectificación y DOCENTE la aprueba', async ({ page }, testInfo) => {
  const motivo = `Rectificación alumno E2E ${Date.now()}`;
  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);
  let adminToken = '';

  try {
    await login.goto();
    await login.loginAndWait('74859612', 'est123');
    await dashboard.goToRequests();
    await page.getByLabel('Mi matrícula activa').selectOption({ index: 1 });
    await page.getByLabel('Curso destino activo').selectOption({
      label: 'Base de Datos Avanzadas · 4to Ciclo - Turno Noche B (2026-II)'
    });
    await page.getByLabel('Motivo de la rectificación').fill(motivo);
    await page.getByRole('button', { name: 'Enviar rectificación' }).click();
    await expect(page.getByText('Solicitud de rectificación enviada correctamente.')).toBeVisible();
    await capture(page, testInfo, '16-solicitud-rectificacion');

    await dashboard.logout();
    await login.loginAndWait('11111111', 'profe123');
    await dashboard.goToRequests();
    const requestRow = page.getByRole('row').filter({ hasText: motivo });
    await requestRow.getByRole('button', { name: /^Aprobar solicitud / }).click();
    await page.getByLabel('Comentario de revisión').fill('Rectificación validada por el docente asignado.');
    await page.getByRole('button', { name: 'Confirmar aprobación' }).click();
    await expect(page.getByText('Solicitud aprobada correctamente.')).toBeVisible();
    await capture(page, testInfo, '17-aprobacion-rectificacion');

    adminToken = await apiLogin(page, '00000000', 'admin123');
    const response = await page.request.get(`${API}/matriculas/alumno/2`, { headers: headers(adminToken) });
    const matriculas = await response.json() as Array<{ seccion: { idSeccion: number } }>;
    expect(matriculas[0].seccion.idSeccion).toBe(2);
  } finally {
    if (!adminToken) adminToken = await apiLogin(page, '00000000', 'admin123');
    const response = await page.request.get(`${API}/matriculas/alumno/2`, { headers: headers(adminToken) });
    const matriculas = await response.json() as Array<{
      idMatricula: number;
      seccion: { idSeccion: number };
    }>;
    for (const matricula of matriculas) {
      if (matricula.seccion.idSeccion !== 1) {
        const restored = await page.request.put(`${API}/matriculas/${matricula.idMatricula}`, {
          headers: headers(adminToken),
          data: { idSeccion: 1 }
        });
        expect(restored.status()).toBe(200);
      }
    }
  }
});
