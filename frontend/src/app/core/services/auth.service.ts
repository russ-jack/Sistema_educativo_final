import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AuthResponse, JwtPayload, LoginRequest, RegistroRequest, RolNombre } from '../models/auth.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private platformId = inject(PLATFORM_ID);
  private apiUrl = 'http://localhost:9090/api/auth';
  private tokenKey = 'auth_token';
  private sessionMetaKey = 'auth_meta';

  constructor(private http: HttpClient) {}

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap((res: AuthResponse) => this.saveSession(res))
    );
  }

  register(request: RegistroRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/registro`, request).pipe(
      tap((res: AuthResponse) => this.saveSession(res))
    );
  }

  private saveSession(res: AuthResponse): void {
    if (!isPlatformBrowser(this.platformId)) return;
    sessionStorage.setItem(this.tokenKey, res.token);
    sessionStorage.setItem(
      this.sessionMetaKey,
      JSON.stringify({ idDocente: res.idDocente ?? null, idAlumno: res.idAlumno ?? null })
    );
  }

  logout(): void {
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.removeItem(this.tokenKey);
      sessionStorage.removeItem(this.sessionMetaKey);
    }
  }

  getToken(): string | null {
    if (isPlatformBrowser(this.platformId)) {
      return sessionStorage.getItem(this.tokenKey);
    }
    return null;
  }

  getDecodedToken(): JwtPayload | null {
    const token = this.getToken();
    if (!token) return null;
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload) as JwtPayload;
    } catch {
      return null;
    }
  }

  isTokenExpired(): boolean {
    const payload = this.getDecodedToken();
    if (!payload || !payload.exp) return true;
    return payload.exp * 1000 < Date.now();
  }

  isAuthenticated(): boolean {
    const token = this.getToken();
    if (!token) return false;
    if (this.isTokenExpired()) {
      this.logout();
      return false;
    }
    return true;
  }

  getUserRole(): RolNombre | null {
    return this.getDecodedToken()?.rol ?? null;
  }

  getUserId(): number | null {
    return this.getDecodedToken()?.idUsuario ?? null;
  }

  getIdDocente(): number | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    const raw = sessionStorage.getItem(this.sessionMetaKey);
    return raw ? JSON.parse(raw).idDocente : null;
  }

  getIdAlumno(): number | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    const raw = sessionStorage.getItem(this.sessionMetaKey);
    return raw ? JSON.parse(raw).idAlumno : null;
  }

  getFullName(): string {
    const payload = this.getDecodedToken();
    if (!payload) return '';
    return `${payload.nombre} ${payload.apellido}`.trim();
  }

  getDni(): string {
    return this.getDecodedToken()?.sub ?? '';
  }

  hasRole(roles: RolNombre[]): boolean {
    const rol = this.getUserRole();
    return rol !== null && roles.includes(rol);
  }
}
