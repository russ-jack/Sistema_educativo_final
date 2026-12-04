import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { AuthService } from './auth.service';
import { JwtPayload } from '../models/auth.model';

function createToken(payload: Partial<JwtPayload> = {}): string {
  const encode = (value: object): string => btoa(JSON.stringify(value))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const claims: JwtPayload = {
    sub: '12345678',
    idUsuario: 10,
    rol: 'ALUMNO',
    nombre: 'Ada',
    apellido: 'Lovelace',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...payload
  };

  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.signature`;
}

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient()]
    });
    service = TestBed.inject(AuthService);
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('accepts a token whose expiration is in the future', () => {
    sessionStorage.setItem('auth_token', createToken());

    expect(service.isTokenExpired()).toBe(false);
    expect(service.isAuthenticated()).toBe(true);
  });

  it('rejects an expired token and clears all session data', () => {
    sessionStorage.setItem('auth_token', createToken({ exp: Math.floor(Date.now() / 1000) - 60 }));
    sessionStorage.setItem('auth_meta', JSON.stringify({ idAlumno: 42, idDocente: null }));

    expect(service.isTokenExpired()).toBe(true);
    expect(service.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('auth_token')).toBeNull();
    expect(sessionStorage.getItem('auth_meta')).toBeNull();
  });

  it('extracts the role and checks allowed roles without elevating permissions', () => {
    sessionStorage.setItem('auth_token', createToken({ rol: 'DOCENTE' }));

    expect(service.getUserRole()).toBe('DOCENTE');
    expect(service.hasRole(['ADMIN', 'DOCENTE'])).toBe(true);
    expect(service.hasRole(['ADMIN'])).toBe(false);
    expect(service.hasRole(['ALUMNO'])).toBe(false);
  });

  it('treats a malformed token as unauthenticated', () => {
    sessionStorage.setItem('auth_token', 'not-a-jwt');

    expect(service.getDecodedToken()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('auth_token')).toBeNull();
  });
});
