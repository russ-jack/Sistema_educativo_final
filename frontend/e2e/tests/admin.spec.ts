import { test, expect, type Page } from '@playwright/test';
import {
  capture,
  CoursesPage,
  DashboardPage,
  LoginPage,
  UsersPage
} from '../pages/AppPages';

test('PF-06: ADMIN crea, edita y elimina un alumno; el nuevo perfil puede iniciar sesión', async ({ page }, testInfo) => {
  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);
  const users = new UsersPage(page);
  const data = {
    dni: '87654321',
    nombre: 'Alumno Prueba',
    apellido: 'Playwright',
    email: 'e2e.alumno@idat.edu.pe',
    password: 'prueba123'
  };

  await login.goto();
  await login.loginAndWait('00000000', 'admin123');
  await dashboard.goToUsers();
  await users.createAlumno(data);
  await users.editName(data.dni, 'Alumno Prueba Editado');
  await capture(page, testInfo, '03-admin-usuarios-crud');

  await dashboard.logout();
  await login.loginAndWait(data.dni, data.password);
  await dashboard.goToEnrollments();
  await expect(page.getByRole('heading', { name: 'Mis Matrículas y Notas' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await dashboard.logout();
  await login.loginAndWait('00000000', 'admin123');
  await dashboard.goToUsers();
  await users.deleteUser(data.dni);
});

test('PF-07: ADMIN gestiona un curso y abre su detalle parametrizado sin perder la sesión', async ({ page }, testInfo) => {
  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);
  const courses = new CoursesPage(page);
  const originalName = 'Curso E2E Playwright';
  const editedName = 'Curso E2E Editado';

  await login.goto();
  await login.loginAndWait('00000000', 'admin123');
  await dashboard.goToCourses();
  await courses.create(originalName, 'Curso creado desde una prueba automatizada de navegador.');
  await courses.openDetail(originalName);
  await capture(page, testInfo, '04-curso-detalle-parametrizado');

  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard\/cursos$/);
  await expect(page.getByRole('button', { name: 'Cerrar Sesión' })).toBeVisible();
  await courses.edit(originalName, editedName);
  await courses.deleteCourse(editedName);
});

test('PF-08: ADMIN registra asignación y matrícula, y luego limpia los datos de prueba', async ({ page }, testInfo) => {
  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);
  const courseName = `Curso E2E Asignación ${Date.now().toString().slice(-6)}`;
  let courseId = 0;

  try {
    await login.goto();
    await login.loginAndWait('00000000', 'admin123');
    courseId = await createTempCourse(page, courseName);

    await dashboard.goToCourses();
    await page.getByLabel('Docente', { exact: true }).selectOption({
      label: 'Carlos Mendoza Ríos (Desarrollo Web y Frontend)'
    });
    await page.getByLabel('Curso', { exact: true }).selectOption({
      label: `${courseName} - 4to Ciclo - Turno Noche B`
    });
    await page.getByRole('button', { name: 'Asignar Docente' }).click();
    await expect(page.getByText('Docente asignado al curso correctamente.')).toBeVisible();
    await capture(page, testInfo, '05-admin-asignacion-curso');

    await dashboard.goToEnrollments();
    await page.getByLabel('Alumno para Matrícula', { exact: true }).selectOption({ label: 'María Quispe Huamán' });
    await page.getByLabel('Sección', { exact: true }).selectOption({
      label: '4to Ciclo - Turno Noche B (2026-II)'
    });
    await page.getByRole('button', { name: 'Registrar Matrícula' }).click();
    await expect(page.getByText('Alumno matriculado en la sección.')).toBeVisible();

    const enrollmentRow = page.getByRole('row')
      .filter({ hasText: 'María Quispe Huamán' })
      .filter({ hasText: '4to Ciclo - Turno Noche B' });
    await expect(enrollmentRow).toBeVisible();
    await capture(page, testInfo, '06-admin-matricula');
    page.once('dialog', dialog => dialog.accept());
    await enrollmentRow.getByRole('button', { name: 'Anular' }).click();
    await expect(page.getByText('Matrícula anulada.')).toBeVisible();
  } finally {
    // Solo se eliminan los datos creados por esta prueba: las asignaciones
    // semilla del docente (incluida Base de Datos Avanzadas) se conservan.
    await removeAssignmentIfExists(page, courseName);
    if (courseId) await deleteTempCourse(page, courseId);
  }
});

async function adminApiToken(page: Page): Promise<string> {
  const response = await page.request.post('http://localhost:9090/api/auth/login', {
    data: { dni: '00000000', contrasena: 'admin123' }
  });
  expect(response.ok()).toBeTruthy();
  const body = await response.json() as { token: string };
  return body.token;
}

async function createTempCourse(page: Page, nombre: string): Promise<number> {
  const response = await page.request.post('http://localhost:9090/api/courses', {
    headers: { Authorization: `Bearer ${await adminApiToken(page)}` },
    data: {
      idSeccion: 2,
      nombre,
      descripcion: 'Curso temporal para validar la asignación docente.',
      estado: true
    }
  });
  expect(response.ok()).toBeTruthy();
  const body = await response.json() as { idCurso: number };
  return body.idCurso;
}

async function deleteTempCourse(page: Page, idCurso: number): Promise<void> {
  const response = await page.request.delete(`http://localhost:9090/api/courses/${idCurso}`, {
    headers: { Authorization: `Bearer ${await adminApiToken(page)}` }
  });
  expect(response.status()).toBe(204);
}

async function removeAssignmentIfExists(page: Page, courseName: string): Promise<void> {
  const headers = { Authorization: `Bearer ${await adminApiToken(page)}` };
  const response = await page.request.get('http://localhost:9090/api/asignaciones', { headers });
  expect(response.ok()).toBeTruthy();
  const assignments = await response.json() as Array<{
    idAsignacion: number;
    curso: { nombre: string };
  }>;
  const existing = assignments.find(item => item.curso.nombre === courseName);
  if (!existing) return;

  const cleanup = await page.request.delete(
    `http://localhost:9090/api/asignaciones/${existing.idAsignacion}`,
    { headers }
  );
  expect(cleanup.status()).toBe(204);
}
