import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

export class LoginPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/login');
    await expect(this.page.getByRole('heading', { name: 'Sistema Académico' })).toBeVisible();
  }

  async login(dni: string, contrasena: string): Promise<void> {
    await this.page.getByLabel('DNI (Usuario)').fill(dni);
    await this.page.getByLabel('Contraseña', { exact: true }).fill(contrasena);
    await this.page.getByRole('button', { name: 'Iniciar Sesión' }).click();
  }

  async loginAndWait(dni: string, contrasena: string): Promise<void> {
    await this.login(dni, contrasena);
    await expect(this.page).toHaveURL(/\/dashboard$/);
    await expect(this.page.getByRole('button', { name: 'Cerrar Sesión' })).toBeVisible();
  }
}

export class DashboardPage {
  constructor(private readonly page: Page) {}

  async goToUsers(): Promise<void> {
    await this.page.getByRole('link', { name: 'Usuarios y Roles', exact: true }).click();
    await expect(this.page).toHaveURL(/\/dashboard\/usuarios$/);
  }

  async goToCourses(): Promise<void> {
    await this.page.getByRole('link', { name: 'Cursos y Secciones', exact: true }).click();
    await expect(this.page).toHaveURL(/\/dashboard\/cursos$/);
  }

  async goToEnrollments(): Promise<void> {
    await this.page.getByRole('link', { name: /Notas y Matrícula|Notas \(Max\. 3\) y Matrículas/ }).click();
    await expect(this.page).toHaveURL(/\/dashboard\/inscripciones$/);
  }

  async goToRequests(): Promise<void> {
    await this.page.getByRole('link', { name: 'Horarios y Solicitudes', exact: true }).click();
    await expect(this.page).toHaveURL(/\/dashboard\/solicitudes$/);
  }

  async goToOffer(): Promise<void> {
    await this.page.getByRole('link', { name: 'Oferta Académica', exact: true }).click();
    await expect(this.page).toHaveURL(/\/dashboard\/oferta$/);
    await expect(this.page.getByRole('heading', { name: 'Oferta Académica', exact: true })).toBeVisible();
  }

  async goToMyClasses(): Promise<void> {
    await this.page.getByRole('link', { name: 'Mi Clase', exact: true }).click();
    await expect(this.page).toHaveURL(/\/dashboard\/mi-clase$/);
    await expect(this.page.getByRole('heading', { name: 'Mi Clase', exact: true })).toBeVisible();
  }

  async logout(): Promise<void> {
    await this.page.getByRole('button', { name: 'Cerrar Sesión' }).click();
    await expect(this.page).toHaveURL(/\/login$/);
  }
}

export class UsersPage {
  constructor(private readonly page: Page) {}

  row(dni: string): Locator {
    return this.page.getByRole('row').filter({ hasText: dni });
  }

  async createAlumno(data: { dni: string; nombre: string; apellido: string; email: string; password: string }): Promise<void> {
    await this.page.getByLabel('Nombres', { exact: true }).fill(data.nombre);
    await this.page.getByLabel('Apellidos', { exact: true }).fill(data.apellido);
    await this.page.getByLabel('DNI (8 dígitos)').fill(data.dni);
    await this.page.getByLabel('Email Institucional').fill(data.email);
    await this.page.getByLabel('Rol', { exact: true }).selectOption({ label: 'Alumno' });
    await this.page.getByLabel('Contraseña', { exact: true }).fill(data.password);
    await this.page.getByRole('button', { name: 'Registrar Usuario' }).click();
    await expect(this.page.getByText('Usuario registrado correctamente.')).toBeVisible();
    await expect(this.row(data.dni)).toBeVisible();
  }

  async editName(dni: string, newName: string): Promise<void> {
    await this.row(dni).getByRole('button', { name: 'Editar' }).click();
    await this.page.getByLabel('Nombres', { exact: true }).fill(newName);
    await this.page.getByRole('button', { name: 'Actualizar Usuario' }).click();
    await expect(this.page.getByText('Usuario actualizado correctamente.')).toBeVisible();
    await expect(this.row(dni)).toContainText(newName);
  }

  async deleteUser(dni: string): Promise<void> {
    this.page.once('dialog', dialog => dialog.accept());
    await this.row(dni).getByRole('button', { name: 'Eliminar' }).click();
    await expect(this.page.getByText('Usuario eliminado.')).toBeVisible();
    await expect(this.row(dni)).toHaveCount(0);
  }
}

export class CoursesPage {
  constructor(private readonly page: Page) {}

  row(name: string): Locator {
    return this.page.getByRole('row').filter({ hasText: name });
  }

  async create(name: string, description: string): Promise<void> {
    await this.page.getByLabel('Nombre del Curso').fill(name);
    await this.page.getByLabel('Sección / Periodo').selectOption({
      label: '5to Ciclo - Turno Noche A (2026-II)'
    });
    await this.page.getByLabel('Descripción', { exact: true }).fill(description);
    await this.page.getByRole('button', { name: 'Guardar Curso' }).click();
    await expect(this.page.getByText('Curso creado correctamente.')).toBeVisible();
    await expect(this.row(name)).toBeVisible();
  }

  async openDetail(name: string): Promise<void> {
    await this.row(name).getByRole('link', { name: 'Ver detalle' }).click();
    await expect(this.page).toHaveURL(/\/dashboard\/cursos\/\d+$/);
    await expect(this.page.getByRole('heading', { name, exact: true })).toBeVisible();
  }

  async edit(currentName: string, newName: string): Promise<void> {
    await this.row(currentName).getByRole('button', { name: 'Editar' }).click();
    await this.page.getByLabel('Nombre del Curso').fill(newName);
    await this.page.getByRole('button', { name: 'Actualizar Curso' }).click();
    await expect(this.page.getByText('Curso actualizado correctamente.')).toBeVisible();
    await expect(this.row(newName)).toBeVisible();
  }

  async deleteCourse(name: string): Promise<void> {
    this.page.once('dialog', dialog => dialog.accept());
    await this.row(name).getByRole('button', { name: 'Eliminar' }).click();
    await expect(this.page.getByText('Curso eliminado.')).toBeVisible();
    await expect(this.row(name)).toHaveCount(0);
  }
}

export class EnrollmentPage {
  constructor(private readonly page: Page) {}

  noteRow(evaluation: string): Locator {
    return this.page.getByRole('row').filter({ hasText: evaluation });
  }

  async selectCourseAndStudent(): Promise<void> {
    await this.page.getByLabel('Curso', { exact: true }).selectOption({ label: 'Desarrollo de Interfaces 3' });
    await this.page.getByLabel('Alumno para Calificación', { exact: true }).selectOption({
      label: 'Russ Jack Tapia Apaza (22222222)'
    });
  }

  async createNote(evaluation: string, grade: string, weight: string): Promise<void> {
    await this.page.getByLabel('Nombre de Evaluación').fill(evaluation);
    await this.page.getByLabel('Calificación (0 - 20)').fill(grade);
    await this.page.getByLabel('Ponderación (%)').fill(weight);
    await this.page.getByRole('button', { name: 'Registrar Nota', exact: true }).click();
  }

  async editNote(evaluation: string, newGrade: string): Promise<void> {
    await this.noteRow(evaluation).getByRole('button', { name: 'Editar' }).click();
    await this.page.getByLabel('Calificación (0 - 20)').fill(newGrade);
    await this.page.getByRole('button', { name: 'Actualizar Nota' }).click();
    await expect(this.page.getByText('Nota actualizada correctamente.')).toBeVisible();
  }

  async deleteNote(evaluation: string): Promise<void> {
    this.page.once('dialog', dialog => dialog.accept());
    await this.noteRow(evaluation).getByRole('button', { name: 'Eliminar' }).click();
    await expect(this.page.getByText('Nota eliminada.')).toBeVisible();
    await expect(this.noteRow(evaluation)).toHaveCount(0);
  }
}

export async function capture(page: Page, testInfo: TestInfo, fileName: string): Promise<void> {
  // Espera a que terminen las transiciones de ruta para que la evidencia no
  // muestre la vista anterior superpuesta, y congela las animaciones CSS.
  await page.waitForTimeout(800);
  const path = `../evidencias/playwright/${fileName}.png`;
  await page.screenshot({ path, fullPage: true, animations: 'disabled' });
  await testInfo.attach(fileName, { path, contentType: 'image/png' });
}

export async function authToken(page: Page): Promise<string> {
  const token = await page.evaluate(() => sessionStorage.getItem('auth_token'));
  if (!token) throw new Error('No existe auth_token en sessionStorage');
  return token;
}
