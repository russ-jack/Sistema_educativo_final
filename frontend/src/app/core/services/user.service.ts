import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Alumno, Docente, RolEntity, User } from '../models/user.model';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private baseUrl = 'http://localhost:9090/api';

  constructor(private http: HttpClient) {}

  getRoles(): Observable<RolEntity[]> {
    return this.http.get<RolEntity[]>(`${this.baseUrl}/roles`);
  }

  getAll(): Observable<User[]> {
    return this.http.get<User[]>(`${this.baseUrl}/users`);
  }

  create(payload: Record<string, unknown>): Observable<User> {
    return this.http.post<User>(`${this.baseUrl}/users`, payload);
  }

  update(id: number, payload: Record<string, unknown>): Observable<User> {
    return this.http.put<User>(`${this.baseUrl}/users/${id}`, payload);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/users/${id}`);
  }

  getDocentes(): Observable<Docente[]> {
    return this.http.get<Docente[]>(`${this.baseUrl}/docentes`);
  }

  getAlumnos(): Observable<Alumno[]> {
    return this.http.get<Alumno[]>(`${this.baseUrl}/alumnos`);
  }

  checkDniExists(dni: string): Observable<boolean> {
    return this.http.get<boolean>(`${this.baseUrl}/users/check-dni/${dni}`);
  }

  checkCorreoExists(correo: string): Observable<boolean> {
    return this.http.get<boolean>(`${this.baseUrl}/users/check-correo/${correo}`);
  }
}
