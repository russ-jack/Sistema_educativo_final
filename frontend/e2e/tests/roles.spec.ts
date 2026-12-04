import { test, expect } from '@playwright/test';
import {
  authToken,
  capture,
  DashboardPage,
  EnrollmentPage,
  LoginPage
} from '../pages/AppPages';

test('PF-03/PF-04: DOCENTE registra y edita la tercera nota, calcula promedio y rechaza la cuarta', async ({ page }, testInfo) => {
  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);
  const enrollment = new EnrollmentPage(page);

  await login.goto();
  await login.loginAndWait('11111111', 'profe123');
  await dashboard.goToEnrollments();
  await enrollment.selectCourseAndStudent();
  await enrollment.createNote('Evaluación E2E', '16', '40');
  await expect(page.getByText('Nota registrada correctamente.')).toBeVisible();
  await expect(enrollment.noteRow('Evaluación E2E')).toBeVisible();
  await expect(page.getByText(/Evaluaciones registradas:/)).toContainText('3 / 3');
  await capture(page, testInfo, '07-docente-tercera-nota');

  await enrollment.editNote('Evaluación E2E', '17');
  await expect(page.getByText(/Promedio Ponderado Actual:/)).toContainText('17.3');
  await enrollment.createNote('Cuarta Evaluación E2E', '15', '20');
  await expect(page.getByRole('alert')).toContainText('Límite alcanzado: máximo 3 evaluaciones');
  await capture(page, testInfo, '08-cuarta-nota-rechazada');

  await enrollment.deleteNote('Evaluación E2E');

  await page.goto('/dashboard/usuarios');
  await expect(page).toHaveURL(/\/acceso-denegado$/);
  await expect(page.getByRole('heading', { name: 'Acceso Denegado', exact: true })).toBeVisible();
});

test('PF-02/PF-04: ALUMNO consulta su promedio, no puede leer notas ajenas ni entrar a usuarios', async ({ page }, testInfo) => {
  const login = new LoginPage(page);
  const dashboard = new DashboardPage(page);

  await login.goto();
  await login.loginAndWait('22222222', 'est123');
  await dashboard.goToEnrollments();
  await page.getByLabel('Mi curso').selectOption({ label: 'Desarrollo de Interfaces 3' });
  await page.getByRole('button', { name: 'Consultar promedio' }).click();

  const result = page.locator('.average-result');
  await expect(result).toContainText('2 / 3');
  await expect(result).toContainText('17.50');
  await capture(page, testInfo, '09-alumno-promedio');

  const token = await authToken(page);
  const otherStudentResponse = await page.request.get('http://localhost:9090/api/notas/alumno/2', {
    headers: { Authorization: `Bearer ${token}` }
  });
  expect(otherStudentResponse.status()).toBe(403);

  await page.goto('/dashboard/usuarios');
  await expect(page).toHaveURL(/\/acceso-denegado$/);
  await expect(page.getByRole('heading', { name: 'Acceso Denegado', exact: true })).toBeVisible();
  await capture(page, testInfo, '10-alumno-acceso-denegado');

  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Cerrar Sesión' })).toBeVisible();
  await dashboard.logout();
  await expect(page.evaluate(() => sessionStorage.getItem('auth_token'))).resolves.toBeNull();
});
