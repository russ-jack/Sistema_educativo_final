import { TestBed, ComponentFixture } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { Register } from './register';
import { AuthService } from '../../core/services/auth.service';
import { AuthResponse } from '../../core/models/auth.model';

const authResponse: AuthResponse = {
  token: 'token-demo',
  idUsuario: 99,
  dni: '44444444',
  nombre: 'Lucía',
  apellido: 'Ramírez',
  email: 'lucia.ramirez@idat.edu.pe',
  rol: 'ALUMNO',
  idAlumno: 12
};

async function setup(): Promise<{
  fixture: ComponentFixture<Register>;
  component: Register;
  authService: { register: ReturnType<typeof vi.fn> };
  router: { navigate: ReturnType<typeof vi.fn> };
}> {
  const authService = { register: vi.fn().mockReturnValue(of(authResponse)) };

  await TestBed.configureTestingModule({
    imports: [Register],
    providers: [
      FormBuilder,
      provideRouter([]),
      { provide: AuthService, useValue: authService }
    ]
  }).compileComponents();

  const router = TestBed.inject(Router);
  vi.spyOn(router, 'navigate').mockResolvedValue(true);

  const fixture = TestBed.createComponent(Register);
  fixture.detectChanges();
  return { fixture, component: fixture.componentInstance, authService, router: router as unknown as { navigate: ReturnType<typeof vi.fn> } };
}

function fillValidForm(component: Register): void {
  component.registroForm.setValue({
    dni: '44444444',
    nombre: '  Lucía  ',
    apellido: '  Ramírez  ',
    email: 'lucia.ramirez@idat.edu.pe',
    contrasena: 'clave123',
    confirmarContrasena: 'clave123'
  });
}

describe('Register', () => {
  it('registers a new student with trimmed data and opens the academic offer', async () => {
    const { component, authService, router } = await setup();
    fillValidForm(component);

    component.onSubmit();

    expect(authService.register).toHaveBeenCalledWith({
      dni: '44444444',
      nombre: 'Lucía',
      apellido: 'Ramírez',
      email: 'lucia.ramirez@idat.edu.pe',
      contrasena: 'clave123'
    });
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard/oferta']);
  });

  it('does not submit when the passwords do not match', async () => {
    const { component, authService } = await setup();
    fillValidForm(component);
    component.registroForm.patchValue({ confirmarContrasena: 'otra-clave' });
    component.registroForm.get('confirmarContrasena')?.markAsTouched();

    component.onSubmit();

    expect(authService.register).not.toHaveBeenCalled();
    expect(component.passwordsMismatch).toBe(true);
  });

  it('does not submit with an invalid DNI', async () => {
    const { component, authService } = await setup();
    fillValidForm(component);
    component.registroForm.patchValue({ dni: '12AB' });

    component.onSubmit();

    expect(authService.register).not.toHaveBeenCalled();
  });

  it('shows the backend message when the DNI or email already exists', async () => {
    const { fixture, component, authService } = await setup();
    authService.register.mockReturnValue(
      throwError(() => new Error('El DNI ya está registrado. Inicia sesión o contacta al administrador.'))
    );
    fillValidForm(component);

    component.onSubmit();
    fixture.detectChanges();

    expect(component.errorMessage).toContain('El DNI ya está registrado');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('El DNI ya está registrado');
  });
});
