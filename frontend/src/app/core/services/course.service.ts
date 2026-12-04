import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Course, Seccion } from '../models/course.model';
import { AsignacionCurso } from '../models/enrollment.model';

@Injectable({
  providedIn: 'root'
})
export class CourseService {
  private baseUrl = 'http://localhost:9090/api';

  constructor(private http: HttpClient) {}

  getAll(): Observable<Course[]> {
    return this.http.get<Course[]>(`${this.baseUrl}/courses`);
  }

  getById(id: number): Observable<Course> {
    return this.http.get<Course>(`${this.baseUrl}/courses/${id}`);
  }

  getCatalogo(): Observable<Course[]> {
    return this.http.get<Course[]>(`${this.baseUrl}/courses/catalogo`);
  }

  create(payload: { idSeccion: number; nombre: string; descripcion: string; estado: boolean }): Observable<Course> {
    return this.http.post<Course>(`${this.baseUrl}/courses`, payload);
  }

  update(id: number, payload: { idSeccion: number; nombre: string; descripcion: string; estado: boolean }): Observable<Course> {
    return this.http.put<Course>(`${this.baseUrl}/courses/${id}`, payload);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/courses/${id}`);
  }

  getSecciones(): Observable<Seccion[]> {
    return this.http.get<Seccion[]>(`${this.baseUrl}/secciones`);
  }

  createSeccion(seccion: Seccion): Observable<Seccion> {
    return this.http.post<Seccion>(`${this.baseUrl}/secciones`, seccion);
  }

  getAsignaciones(): Observable<AsignacionCurso[]> {
    return this.http.get<AsignacionCurso[]>(`${this.baseUrl}/asignaciones`);
  }

  getAsignacionesByDocente(idDocente: number): Observable<AsignacionCurso[]> {
    return this.http.get<AsignacionCurso[]>(`${this.baseUrl}/asignaciones/docente/${idDocente}`);
  }

  assignDocente(idDocente: number, idCurso: number): Observable<AsignacionCurso> {
    return this.http.post<AsignacionCurso>(`${this.baseUrl}/asignaciones`, { idDocente, idCurso });
  }
}
