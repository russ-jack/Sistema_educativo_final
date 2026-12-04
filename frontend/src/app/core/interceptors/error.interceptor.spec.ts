import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { errorInterceptor } from './error.interceptor';
import { AuthService } from '../services/auth.service';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;
  let authService: { logout: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    authService = { logout: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authService }
      ]
    });

    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('keeps the inactive-account message and does not redirect a login 403', async () => {
    const message = 'Usuario inactivo. Contacte al administrador.';
    const response = firstValueFrom(http.get('http://localhost:9090/api/auth/login'));
    const rejection = expect(response).rejects.toThrow(message);

    httpTesting.expectOne('http://localhost:9090/api/auth/login').flush(
      { message },
      { status: 403, statusText: 'Forbidden' }
    );

    await rejection;
    expect(navigate).not.toHaveBeenCalled();
    expect(authService.logout).not.toHaveBeenCalled();
  });

  it('redirects a non-login 403 to access denied', async () => {
    const response = firstValueFrom(http.get('http://localhost:9090/api/users'));
    const rejection = expect(response).rejects.toThrow('Sin permisos');

    httpTesting.expectOne('http://localhost:9090/api/users').flush(
      { message: 'Sin permisos' },
      { status: 403, statusText: 'Forbidden' }
    );

    await rejection;
    expect(navigate).toHaveBeenCalledWith(['/acceso-denegado']);
  });
});
