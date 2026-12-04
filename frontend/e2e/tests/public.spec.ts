import { test, expect } from '@playwright/test';
import { capture, LoginPage } from '../pages/AppPages';

test('PF-01: rechaza credenciales incorrectas sin cerrar la vista de login', async ({ page }, testInfo) => {
  const login = new LoginPage(page);
  await login.goto();
  await capture(page, testInfo, '01-login');

  await login.login('00000000', 'clave-incorrecta');

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('alert')).toContainText('Credenciales incorrectas');
});

test('PF-05: muestra una vista para una ruta inexistente', async ({ page }, testInfo) => {
  await page.goto('/ruta-que-no-existe');

  await expect(page).toHaveURL(/\/ruta-que-no-existe$/);
  await expect(page.getByRole('heading', { name: '404', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Página No Encontrada', exact: true })).toBeVisible();
  await capture(page, testInfo, '02-ruta-404');
});
