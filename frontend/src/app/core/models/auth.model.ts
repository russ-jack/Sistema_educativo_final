export type RolNombre = 'ADMIN' | 'DOCENTE' | 'ALUMNO';

export interface LoginRequest {
  dni: string;
  contrasena: string;
}

export interface RegistroRequest {
  dni: string;
  nombre: string;
  apellido: string;
  email: string;
  contrasena: string;
}

export interface AuthResponse {
  token: string;
  idUsuario: number;
  dni: string;
  nombre: string;
  apellido: string;
  email: string;
  rol: RolNombre;
  idDocente?: number;
  idAlumno?: number;
}

export interface JwtPayload {
  sub: string;
  idUsuario: number;
  rol: RolNombre;
  nombre: string;
  apellido: string;
  iat: number;
  exp: number;
}
