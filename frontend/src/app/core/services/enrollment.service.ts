import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Matricula, MatriculaResponse, NotaCurso, PromedioResponse } from '../models/enrollment.model';

@Injectable({
  providedIn: 'root'
})
export class EnrollmentService {
  private baseUrl = 'http://localhost:9090/api';

  constructor(private http: HttpClient) {}

  getMatriculas(): Observable<Matricula[]> {
    return this.http.get<Matricula[]>(`${this.baseUrl}/matriculas`);
  }

  getMatriculasByAlumno(idAlumno: number): Observable<Matricula[]> {
    return this.http.get<Matricula[]>(`${this.baseUrl}/matriculas/alumno/${idAlumno}`);
  }

  createMatricula(idAlumno: number, idSeccion: number): Observable<MatriculaResponse> {
    return this.http.post<MatriculaResponse>(`${this.baseUrl}/matriculas`, { idAlumno, idSeccion });
  }

  deleteMatricula(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/matriculas/${id}`);
  }

  // Notas (Max. 3 evaluaciones por alumno y curso + Promedio ponderado)
  getNotas(): Observable<NotaCurso[]> {
    return this.http.get<NotaCurso[]>(`${this.baseUrl}/notas`);
  }

  getNotasByAlumno(idAlumno: number): Observable<NotaCurso[]> {
    return this.http.get<NotaCurso[]>(`${this.baseUrl}/notas/alumno/${idAlumno}`);
  }

  getPromedio(idCurso: number, idAlumno: number): Observable<PromedioResponse> {
    return this.http.get<PromedioResponse>(
      `${this.baseUrl}/notas/promedio?idCurso=${idCurso}&idAlumno=${idAlumno}`
    );
  }

  createNota(payload: {
    idCurso: number;
    idAlumno: number;
    nombreEvaluacion: string;
    calificacion: number;
    ponderacion: number;
  }): Observable<NotaCurso> {
    return this.http.post<NotaCurso>(`${this.baseUrl}/notas`, payload);
  }

  updateNota(id: number, payload: { nombreEvaluacion: string; calificacion: number; ponderacion: number }): Observable<NotaCurso> {
    return this.http.put<NotaCurso>(`${this.baseUrl}/notas/${id}`, payload);
  }

  deleteNota(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/notas/${id}`);
  }
}
